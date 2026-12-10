# Crexendo KB Help

A NetSapiens Flow remote app that puts a **Help** button on Flow pages and in their
add/edit forms. The button opens the matching Crexendo knowledge base article in a
**resizable tray** inside the portal. The article is fetched **live from crexendo.help
on every click**, so edits published in Helpjuice show up right away, with no
release of this app.

First page covered: **Call Queues**

| Where                                 | What the user sees                                                                                                      | Article                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Call Queues page header               | A **Help** button, drawn by Flow in its own header style                                                                | How To: Create and Edit Call Queues (from the top) |
| Top of the add / edit call queue form | A **Help with call queues** button. The tray opens on the **left**, so the form stays visible and editable on the right | Same article, scrolled to **Create a Call Queue**  |

## The tray

- **Resize:** drag the tray's inner edge. You can also focus the edge with Tab and use ← / → (Home and End go to narrowest and widest), or double-click it to switch between normal and wide reading width.
- **Open in a new tab** (↗) opens the article on crexendo.help.
- **Reload** fetches the article again.
- **Dock left/right** moves the tray to the other side of the screen.
- **Close** (✕), or press Esc while focus is in the tray.
- **Links to other KB articles** open inside the tray, with a Back button. Cmd/Ctrl-click opens them in a new tab instead.
- Width and side are saved per user in the app's Flow storage. Pages and forms remember their sides separately.
- It follows Flow's light and dark modes. Everything is drawn with Flow's own kit components (`flowContext.ui`).

## How the live fetch works

crexendo.help serves its public article pages with `Access-Control-Allow-Origin: *`. I checked this on 2026-12-10. Because of that header, the portal can read an article with a plain cross-origin `GET` (`cache: 'no-store'`, no cookies). The Helpjuice JSON API is not used, because it needs an API key and a key can't ship in a browser bundle.

The page is parsed with an **allowlist**. The parser keeps the article body (`.helpjuice-article-body-content`) and turns it into a small content tree: paragraphs, headings, lists, tables, images, video, callouts, accordions, links and glossary terms. Kit components then draw that tree. **No HTML from the article is ever put into the DOM**, so scripts, iframes, forms, event handlers and inline styles cannot get through. Only https images and video are shown, and links are limited to http, https and mailto.

If Helpjuice changes its page template and the body container disappears, the tray says so and offers **Open in a new tab**. It does not show a blank panel.

## Things to confirm on your Flow build

1. **Route patterns** (confirmed): `/manage/:domain/call-center/queues` (an admin drilled into a domain, e.g. `/manage/bobstelemarketing/call-center/queues`) and `/home/domain/call-center/queues` (the domain's own Office Manager).
2. **The page has a `page-content-after` zone.** The tray is drawn from there. If a Flow build doesn't render that zone on Call Queues, the header button still works but falls back to Flow's own side panel. That panel has a fixed width and no drag. The form button is not affected, because it hosts the tray itself.
3. **Keyboard focus while the form is open.** Flow's add/edit form is a modal drawer, and MUI modals keep keyboard focus inside themselves. While the form is open, the tray works with the **mouse**: scroll, drag, click links and buttons. Tabbing into the tray is not possible. This was tested against an MUI Drawer in a local harness. Neither the SDK nor the app can turn this off. Only a host change could.

## Develop

```bash
npm install
npm run dev            # serves http://localhost:5021/remoteEntry.js
```

To load it into a shared Flow without replacing the published app, run it as a separate registration: `MF_NAME=crexendoKbHelpLocal npm run dev`, and register `webpack_module: crexendoKbHelpLocal`. See the flow-sdk README, "Local development".

## Check

```bash
npm run typecheck && npm run lint && npm run format && npm test
npm run build && npm run verify      # flow-verify-bundle: PASS, no warnings
```

`npm test` runs the parser against `test/fixtures/call-queues.html`, a trimmed copy of the live article. The tests cover the header fields, callouts, accordions, tables, list start numbers, section lookup, and unsafe content being dropped.

## Deploy with GitHub

Two workflows are included, adapted from NetSapiens' flow-sdk-demo:

- `.github/workflows/checks.yml` runs the typecheck, lint and tests on every push and pull request.
- `.github/workflows/deploy-pages.yml` runs on every push to `main`. It builds, tests, runs `flow-verify-bundle`, and publishes `dist/` to GitHub Pages at `https://<owner>.github.io/<repo>/remoteEntry.js`. It also keeps the previous two releases' chunks so open sessions don't break. Then it tells Flow to verify and pin the new build.

It refuses to publish changed code under an unchanged `version`, so **bump `version` in `package.json` with every code change.**

One-time setup:

1. Create a repo and push this project to `main`. Pages on a private repo needs a paid GitHub plan; a public repo works on any plan.
2. **Settings → Pages → Source: GitHub Actions.**
3. The first push publishes the bundle. Open the run's `deploy` job to get the Pages URL.
4. In Flow, have an operator add `<owner>.github.io` to the **approved CDN origins**.
5. Register the app in Flow: **Platform → UI SDK Management → Registered Apps → Add App**. Use `webpack_module` `crexendoKbHelp` and the Pages `remoteEntry.js` URL.
6. For automatic Flow deploys, add to the repo (**Settings → Secrets and variables → Actions**):

   - Secret `FLOW_API_TOKEN`: a Flow **API key** (not a login token, which expires after 4 hours). Give it Reseller scope and `allowed-models = horizon_extension_version,horizon_extensions`. A platform-global app needs a Super User key.
   - Variable `FLOW_API_BASE_URL`: your Flow origin, e.g. `https://portal.example.com` (no `/ns-api`).
   - Variable `FLOW_APP_ID`: optional, defaults to `crexendo-kb-help`.

   Without these, Pages still publishes. You then press **Deploy** on the app's row in Registered Apps after each release.

## Adding more pages

1. Add an entry to `src/content/articles.ts`: the article URL, plus an optional `section`, which is the id prefix of a heading or accordion in the article (for example `create-a-call-queue`).
2. In `src/App.tsx`, register the three extensions for the new page's routes: the header action, the `page-content-after` tray host, and the `form-section-before` button. Keep route patterns as string literals at the call site, because the platform analyser reads them from the source.
3. If the form button's wording should change, add a label to `src/content/copy.ts`.

## Layout

```
src/
  App.tsx                         registrations (headless)
  content/articles.ts             which article goes where (URLs only)
  content/copy.ts                 all UI strings
  kb/fetchArticle.ts              live fetch, crexendo.help only
  kb/parseArticle.ts              allowlist parser → content tree
  kb/ArticleBody.tsx              content tree → kit components
  kb/ArticleView.tsx              title, updated date, loading/error states
  tray/HelpTray.tsx               the resizable tray
  tray/TrayHost.tsx               portals the tray from whichever host is mounted
  tray/trayStore.ts               open/close/back/reload + host election
  tray/openHelp.ts                entry point; side-panel fallback
  tray/ArticleSidePanel.tsx       the fallback panel
  tray/trayPrefs.ts               width/side, saved in Flow storage
  extensions/CallQueueFormHelpButton.tsx
  extensions/CallQueuesPageTrayHost.tsx
```
