import { useCallback, useEffect, useId, useState, useRef } from "react";
import type { ModelKey, ModelOption, ReleaseNotes } from "../../../../shared/ipc.ts";
import { errorDetail } from "../../../../shared/ui/errors.ts";
import { useLocale, useT } from "../../i18n/use-t.ts";
import { Markdown } from "../../markdown/Markdown.tsx";
import { useAppInfo, useOmpStatus } from "../../store/index.ts";
import { Button, IconButton, Disclosure, Notice, SectionHead } from "../../ui/controls.tsx";
import { Globe } from "../../icons.tsx";
import { ConfirmDialog } from "../../ui/Dialog.tsx";
import { Reveal } from "../../ui/Reveal.tsx";
import { ModelPicker } from "../composer/ModelPicker.tsx";
import { changelogResource } from "./integrations-data.ts";

const preference = "studio.changelog.translator.v1";
function saved(): ModelKey | null {
  try {
    const key = JSON.parse(localStorage.getItem(preference) ?? "null") as ModelKey | null;
    return typeof key?.provider === "string" && typeof key.modelId === "string" ? key : null;
  } catch {
    return null;
  }
}
function nameOf(key: ModelKey | null) {
  return key ? key.provider + "/" + key.modelId : "";
}
async function fingerprint(body: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
  return Array.from(new Uint8Array(buf), (n) => n.toString(16).padStart(2, "0")).join("");
}
export function Changelog() {
  const t = useT(),
    locale = useLocale(),
    studio = useAppInfo()?.releaseNotes,
    omp = useOmpStatus();
  const load = changelogResource.useLoad("changelog");
  const latest = (load.kind === "ready" ? load.data : "previous" in load ? load.previous : null)?.[0];
  const [model, setModel] = useState(saved);
  const [picker, setPicker] = useState(false);
  const [selection, setSelection] = useState<ModelOption | null>(null);
  const [storeError, setStoreError] = useState(false);
  const choose = (option: ModelOption) => {
    try {
      localStorage.setItem(preference, JSON.stringify(option.key));
      if (nameOf(option.key) !== nameOf(model)) setModel(option.key);
      setSelection(option);
      setStoreError(false);
    } catch {
      setStoreError(true);
    }
  };
  const current = locale;
  const common = { model, select: () => setPicker(true) };
  return (
    <section className="st-section" data-testid="changelog">
      <SectionHead title={t("integrations.changelog.title")} />
      {studio && (
        <Entry
          {...common}
          key={"studio" + current + studio.version}
          component="studio"
          notes={studio}
          version={studio.version}
        />
      )}
      {omp?.state === "ready" && (
        <Entry
          {...common}
          key={"omp" + current + omp.version}
          component="omp"
          notes={latest?.version ? { ...latest, version: latest.version } : null}
          version={latest?.version ?? omp.version}
          fallback={latest?.body ?? (load.kind === "ready" ? "" : undefined)}
          error={load.kind === "error" ? errorDetail(load.error) : null}
        />
      )}
      {storeError && <Notice tone="error">{t("integrations.changelog.failure")}</Notice>}
      <ModelPicker
        open={picker}
        onClose={() => setPicker(false)}
        translationPick={choose}
        model={selection}
        thinkingLevels={[]}
        thinkingLevel={null}
        running={false}
        projectId={null}
        loadModels={async () => {
          const list = await window.studio.listModels(false);
          setSelection(list.find((x) => nameOf(x.key) === nameOf(model)) ?? null);
          return list;
        }}
        setModel={async () => {}}
        setThinking={async () => {}}
      />
    </section>
  );
}
interface Props {
  component: "studio" | "omp";
  notes: ReleaseNotes | null;
  version: string | null;
  error?: string | null;
  fallback?: string | undefined;
  model: ModelKey | null;
  select(): void;
}
function Entry({ component, notes, version, error, fallback, model, select }: Props) {
  const t = useT(),
    locale = useLocale(),
    bodyId = useId(),
    testId = "changelog-" + component;
  const [expanded, expand] = useState(false),
    [busy, setBusy] = useState(false),
    [waiting, wait] = useState(false);
  const current = useRef(model);
  current.current = model;
  const [failure, fail] = useState(false),
    [confirm, ask] = useState(false);
  const [translated, setTranslation] = useState(""),
    [show, setShow] = useState(false);
  useEffect(() => {
    setTranslation("");
    setShow(false);
    fail(false);
    wait(false);
    ask(false);
  }, [model]);
  const load = () => {
    if (component === "omp" && (!notes || error)) void changelogResource.load("changelog");
  };
  const request = useCallback(
    async (confirmed: boolean) => {
      if (!model || !notes || busy) return;
      setBusy(true);
      fail(false);
      try {
        const value = await window.studio.translateNotes(
          component,
          notes.version,
          await fingerprint(notes.body),
          model,
          confirmed,
        );
        if (current.current !== model) return;
        if (value === null) {
          ask(true);
          return;
        }
        setTranslation(value);
        setShow(true);
        expand(true);
      } catch {
        if (current.current === model) fail(true);
      } finally {
        setBusy(false);
      }
    },
    [busy, component, model, notes],
  );
  useEffect(() => {
    if (!waiting) return;
    if (notes) {
      wait(false);
      void request(false);
    } else if (error || fallback !== undefined) {
      wait(false);
      fail(true);
    }
  }, [waiting, notes, error, fallback, request]);
  const act = () => {
    if (!model) {
      select();
      return;
    }
    expand(true);
    if (translated) {
      setShow(!show);
      return;
    }
    if (!notes) {
      if (fallback !== undefined) {
        fail(true);
        return;
      }
      wait(true);
      load();
      return;
    }
    void request(false);
  };
  const translating = busy || waiting;
  const action = translating
    ? t("integrations.changelog.busy")
    : show
      ? t("integrations.changelog.original")
      : translated
        ? t("integrations.changelog.translated")
        : t("integrations.changelog.translate");
  const modelName = nameOf(model);
  const canTranslate = locale !== "en" && (component !== "studio" || locale !== "zh-CN");
  return (
    <div className="st-changelog" data-testid={testId}>
      <div className="st-release-row">
        <Disclosure
          expanded={expanded}
          controls={bodyId}
          onToggle={() => {
            if (!expanded) load();
            expand(!expanded);
          }}
          testId={testId + "-toggle"}
        >
          <span className="st-changelog-name">{component === "studio" ? "omp-studio" : "omp"}</span>
          {version && <span className="st-changelog-version">{version}</span>}
          {notes?.date && <span className="st-muted">{notes.date}</span>}
        </Disclosure>
        {canTranslate && (
          <div className="st-translate-actions">
            <Button
              testId={testId + "-translate"}
              size="sm"
              icon={<Globe size={14} />}
              title={modelName || t("integrations.changelog.missing")}
              disabled={translating}
              onClick={act}
            >
              {action}
            </Button>
            <IconButton
              testId={testId + "-settings"}
              label={t("integrations.changelog.settings") + (modelName ? " · " + modelName : "")}
              onClick={select}
              disabled={translating}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M10 2h4l.6 2.5 2 .9 2.3-1.3 2.9 3-1.4 2.2.9 2 2.1.7v3l-2.6.7-.8 1.6 1 2-3 2.7-2.1-1.3-1.7.7-.6 2H10l-.6-2.4-1.9-.8-2.2 1.1-2.8-2.9 1.3-2.3-.8-1.9L1 14v-4l2.4-.6.7-1.9-1.2-2L6 2.8l2.2 1.4 1.3-.5Z"
                  transform="translate(.6 .1) scale(.93)"
                />
                <circle cx="12" cy="12" r="3.6" />
              </svg>
            </IconButton>
          </div>
        )}
      </div>
      <Reveal open={expanded} id={bodyId}>
        <div className="st-changelog-body">
          {error && (
            <Notice tone="error" testId="changelog-failed">
              {t("integrations.loadFailed", { message: error })}
            </Notice>
          )}
          {failure && <Notice tone="error">{t("integrations.changelog.failure")}</Notice>}
          {!notes && fallback === undefined && !error && <p className="st-muted">{t("integrations.loading")}</p>}
          {show && (
            <div className="st-muted st-translation-credit">
              {t("integrations.changelog.translated")} · {modelName}
            </div>
          )}
          {(notes || fallback) && <Markdown source={show ? translated : (notes?.body ?? fallback ?? "")} />}
        </div>
      </Reveal>
      {confirm && (
        <ConfirmDialog
          testId="translate-confirm"
          title={
            t("integrations.changelog.translate") +
            " · " +
            (component === "studio" ? "omp-studio" : "omp") +
            " " +
            version
          }
          body={
            <>
              <strong className="st-translation-credit">{modelName}</strong>
              <p>{t("integrations.changelog.cost")}</p>
            </>
          }
          confirmLabel={t("integrations.changelog.translate")}
          onConfirm={() => {
            ask(false);
            void request(true);
          }}
          onCancel={() => ask(false)}
        />
      )}
    </div>
  );
}
