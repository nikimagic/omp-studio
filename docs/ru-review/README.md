# Russian settings, contextual help and layout review

**For DawnJson and contributors** · 14 December 2026 · [#33](https://github.com/DawnJson/omp-studio/issues/33) · [#36](https://github.com/DawnJson/omp-studio/issues/36) · [original translation PR #34](https://github.com/DawnJson/omp-studio/pull/34)

感谢你们在 0.15.0 中开放高级设置翻译。俄语设置表已单独提交，方便独立审阅。下方另附界面修复、滚动问题复现步骤和帮助卡片原型。帮助卡片目前仅用于讨论，尚未接入此分支的源码。欢迎告诉我们希望先收到哪部分 PR。

Base [Studio v0.15.1](https://github.com/DawnJson/omp-studio/commit/3b0cf2ab8c7682ec99ed8d9391a8f08a40f1f2ca), OMP 19.6.0, Windows, Russian. Russian translation by **GPT-6.3 Astra**. Project direction, wording decisions and hands-on feedback by **nikimagic**. Chinese and English review, behavior checks against code, independent critique by Sol 6.2 Ultra and selected visual checks by Terra 6.1. Owner acceptance remains in progress.

## Review independently

| Scope | Review | What changes |
| --- | --- | --- |
| Advanced settings | [c1bfadd](https://github.com/nikimagic/omp-studio/commit/c1bfadd) | Six files on `i18n/ru-advanced-settings`. Russian table, registration, ompcfg, tests and both changelogs. |
| Russian copy | [5515004](https://github.com/nikimagic/omp-studio/commit/5515004) | 21 more locale modules. Review separately, particularly translated theme names. |
| Layout | [4962540](https://github.com/nikimagic/omp-studio/commit/4962540) | CSS for quotas, context, reasoning levels and Advanced navigation. Includes paired changelog entries covering the source changes. |
| Scroll regression | [56bdbcd](https://github.com/nikimagic/omp-studio/commit/56bdbcd) | Four lines in `Cells.tsx`. See reproduction below. |
| Help cards | [Modes](mode-help/modes.json) · [Forms](forms-help/cards.json) · [Roles](forms-help/roles.json) | Design and implementation references only. The local prototype ran in Electron. Building this branch alone does **not** enable these cards. |

### Translation and compatibility

The audit covered 2,106 message keys across 53 namespaces, including 22 plural entries. These are coverage figures, not the number of new translations. The 26 English-only process/tool keys remain outside this work. We compared Chinese first, English second and checked ambiguous actions against their callers. For example, Git text distinguishes staging from discarding changes. We kept command names and IDs intact. Display names such as «Нефрит» and «Императорский» are deliberate adaptations. We can retain international theme names if preferred.

The additional 544 entries in [ru.ts](../../src/shared/i18n/omp-settings/ru.ts) use the existing label, description and fingerprint contract. For 158 empty English descriptions we used the Chinese guidance and checked behavior. A changed description keeps its Russian label and falls back to OMP text. [Tests](../../test/omp-settings-texts.test.ts) exercise empty and changed descriptions, absent tables and unknown keys. Try searching for «Голосовой ввод» or «Память» in Russian. Search coverage for every option caption is not assumed.

### Reproduce the jump in Advanced → Voice

1. On the baseline layout with Russian strings, use Windows scaling 200%, Studio text size 14, a 1260 × 752 logical test viewport and an OMP schema with 15 Voice settings. The exact range varies with wrapping. Choose a height where the final row is just below the fold.
2. Open Settings → Advanced → Voice. Place the pointer over the content and wheel down past the last row. Repeat without moving up.
3. In the affected local build, the scroll position went from 0 to 81.96 and back to 0 in roughly 20–30 ms. The scroll area measured 758 CSS pixels high with 840 pixels of content. Repeated downward input looked like a loop.
4. The active subsection changes at the bottom. Rendering again calls `naturalWidths` in [Cells.tsx](../../src/renderer/src/features/settings/Cells.tsx). Temporary single-row measurement shrinks the grid, so the browser clamps the scroll offset before the rows return. Disabling scroll anchoring or sticky positioning did not resolve it.
5. The proposed change holds the grid's current height as a temporary minimum, then restores its prior inline style. In the isolated renderer with the equivalent change, repeated downward ticks stayed at the bottom, Voice dialogue remained selected, and scrolling back up worked. No fixed row height or synthetic scroll restoration is needed.

Please also test resizing, text zoom, switching categories, keyboard navigation and a change of active subsection near the bottom. Selecting headings that cannot reach the top can leave a different item highlighted. This separate navigation case remains open. The A/B reproduction used the localized build, not a clean upstream binary across all platforms.

### Help design

Download this branch and open [mode-help/gallery.html](mode-help/gallery.html) or [forms-help/gallery.html](forms-help/gallery.html) locally. GitHub displays HTML source. Both galleries embed example data and work offline. Gallery selections do not edit Studio. The images below are from an isolated profile with demonstration records.

- **108 setting guides.** The schema sample contains 100 visible enum settings with 393 values. Four on/off pairs use notification switches. The remaining 96 account for 385 alternatives. Two compression lists, four switches and six Studio controls complete the 108 guides. The memory card shows all five backends and warns that local storage still allows model requests. Long cards scroll independently and highlight the selected value.
- **46 form help types and 16 role notes.** Shared scope guidance appears in MCP, SSH and skills. Explain transport, credentials, inheritance, endpoint discovery, model roles and fallback, install destinations and plugin scope. Plugin descriptions and dynamic options come from the plugin schema. Do not infer semantics for unknown values or echo secrets.
- **Integration proposal.** Use Studio's native info component with a localized option list, current value and optional warning. Check [schema fingerprints and IDs](mode-help/schema.json) before showing enum help. Fall back to the original hint for redacted, unknown or stale entries. Use only visible choices for dynamic controls. Keep the component language-neutral with text in locale tables. The [mode helper](mode-help/renderer.md) and [form helper](forms-help/renderer.md) show the local prototype logic and depend on bundle-specific aliases. They need a source-level port. See [mode styles](mode-help/style.css), [form styles](forms-help/help.css) and the [form map](forms-help/sections.json).

### Validation and boundaries

Node 24.22.3. On the combined source revision the repository check passed, as did 33 tests across eight suites. The two optional local private-pattern lists were unavailable. The package script entry points were run directly with Node. To repeat with npm:

```sh
npm run omp:settings-texts
npm run check
npx vitest run test/omp-settings-texts.test.ts test/config-sections.test.ts test/cell-packing.test.ts test/i18n-ru.test.ts test/i18n-terms.test.ts test/i18n.test.ts test/settings-store.test.ts test/notify-settings.test.ts
```

All three settings tables reported zero missing, stale or removed entries. Local Electron tests used 900 × 752 and 1280 × 752 at 2×. The mode run recorded 218 visits, including a recheck of the thinking-level variants after animation, and six long-card scroll checks. Forms had 68 visits and 20 role rechecks per width. The tests checked that opening help did not toggle SSH compatibility or discovery. They did not authenticate real accounts, connect to MCP or SSH, install plugins or exercise every third-party schema. No binaries, account exports or user profiles are included.

## Ten examples

### 1. Usage and limits — reserve space for the scrollbar alongside quota values.

![Usage and limits — reserve space for the scrollbar alongside quota values.](images/01-quotas.png)

### 2. Context — wrap the session summary and keep numeric columns separate.

![Context — wrap the session summary and keep numeric columns separate.](images/02-context.png)

### 3. Model picker — fit all six reasoning choices at narrow width.

![Model picker — fit all six reasoning choices at narrow width.](images/03-reasoning.png)

### 4. Memory — compare storage, retention and possible external model requests.

![Memory — compare storage, retention and possible external model requests.](images/04-memory.png)

### 5. MCP — distinguish stdio, HTTP and SSE and explain editing constraints.

![MCP — distinguish stdio, HTTP and SSE and explain editing constraints.](images/05-mcp.png)

### 6. SSH — explain compatibility mode and shell requirements.

![SSH — explain compatibility mode and shell requirements.](images/06-ssh.png)

### 7. Providers — clarify where discovery requests go before saving.

![Providers — clarify where discovery requests go before saving.](images/07-provider.png)

### 8. Model roles — Vision, reasoning and fallback behavior.

![Model roles — Vision, reasoning and fallback behavior.](images/08-roles.png)

### 9. Skills — show which agents can see a skill at each destination.

![Skills — show which agents can see a skill at each destination.](images/09-skills.png)

### 10. Plugins — distinguish user and project installation scopes.

![Plugins — distinguish user and project installation scopes.](images/10-plugins.png)
