# Marcone Marketing Asset Library

A searchable library of marketing **campaigns**. Each campaign can hold one or more PDFs and one or more emails (Mailchimp reports/archives), is tagged with country, region and categories, and has optional start/end dates. Users can search, filter, open each PDF/email, and request a campaign by email to ryan.peterson@marcone.com. No installs and no build step: plain HTML, CSS and JavaScript. `index.html` is the entry point.

## Folder map

```
index.html                 the app / entry point (double-click to preview)
logo.svg                   Marcone logo used in the header
favicon.ico                browser tab icon
app.css, js/               app code (data.js decides each campaign's status)
data/assets.js             THE DATABASE (you edit this)
data/search-index.js       text from inside the PDFs (generated; do not edit)
assets/                    hosted files, ONE FOLDER PER CAMPAIGN (e.g. assets/boise-shipout-campaign/ holds its PDF and banner image)
admin/index-builder.html   checks assets.js and builds search-index.js from your PDFs
admin/self-test.html       automatic checks (should say ALL PASSED)
ui/                        the Marcone style library (ui/STYLE-GUIDE.md, ui/styleguide.html)
```

## The data structure
Each entry in `data/assets.js` is a campaign:

```json
{
  "name": "Boise Ship Out Branch Campaign",
  "description": "Optional short text.",
  "startDate": "2026-11-25T00:00:00",
  "endDate": "2026-12-31T23:59:59",
  "isActive": true,
+
+  "countries": ["US"],
  "countries": ["US"],
+
+  "pdfs":   [
  "pdfs":   [ { "label": "Flyer", "url": "https://example.com/flyer.pdf" },
              { "label": "Counter sign", "url": "assets/my-campaign/sign.pdf" } ],
  "emails": [ { "label": "Send 1", "url": "https://mailchi.mp/example/campaign" } ]
}
```

| Field | Required | Notes |
|---|---|---|
| `name` | yes | Title. The internal id is made from it. |
| `description` | no | Shown under the title and searched. |
| `startDate` | no | `"2026-09-01"` or `"2026-09-01T08:00:00"` (local time). **Left out = visible from the day it is published.** |
| `endDate` | no | Left out = no end date. A date without a time (`"2026-11-30"`) runs through the end of that day. |
| `isActive` | yes | `true` / `false` (no quotes). `false` hides it. |
| `categories` | yes | Free text list. New ones (e.g. `"Holiday"`) appear in the filter automatically. Keep capitalisation consistent. |
| `countries` | no | Countries from `locations` (`"US"`, `"Canada"`). Empty = applies to every country. |
| `regions` | no | Regions from `locations`. **Leave the field out (or `[]`) = all regions of its countries.** A region should belong to one of the campaign's countries. |
| `image` | no | Picture for the campaign card: a web address or a relative path like `assets/boise-shipout-campaign/boise-ship-out-branch-banner.png`. The card's picture area is a **2:1** banner (e.g. 600 x 300 px); other shapes are cropped to fill it, keeping the TOP of the picture (so a flyer's first page shows its header and logo). Leave it out (or `""`) and the PDF/email icon is shown; a picture that fails to load falls back to the icon. |
| `pdfs` | one of `pdfs` / `emails` | List of `{ "label": "...", "url": "..." }`. `label` is optional. Use `[]` if none. |
| `emails` | one of `pdfs` / `emails` | Same shape. Use `[]` if none. |

**Countries and regions** are defined once, near the top of `data/assets.js`, in `"locations"`:

```json
"locations": {
  "US":     ["Southwest", "Northeast", "Midwest", "Southeast", "Northwest"],
  "Canada": ["West", "Prairies", "Ontario", "Quebec", "East"]
}
```

To add a country or region, add it there, then use the exact same spelling on campaigns (the admin checker flags typos and mismatched country/region pairs).

**How country and region work on the page:** they are the top-level controls, not sidebar filters.
- A **US / Canada switch** sits under the title. Exactly one country is always selected, and only that country's content shows. On load it uses the choice saved in the browser (`localStorage` key `marcone-asset-library:country`), or **US** the first time. Changing the switch updates the saved choice.
- Under it, **region buttons** list only the selected country's regions (switching to Canada replaces the US regions). Pick **All regions** (default) or **exactly one** region; click the active region again to return to All. A campaign without a `regions` field counts as every region of its country, so it shows for All and for each of that country's regions.
- The sidebar then offers **Category** and **Asset Type** (PDF / Email). Categories are shared by PDFs and emails and list only the categories used by the selected country's campaigns; a category or type that doesn't exist in the newly selected country is dropped when you switch. On small screens (under 900px) the sidebar filters sit under one **Filters** header that is collapsed by default (it shows a count of active filters); on larger screens they are always visible.
- A campaign with no country shows in every country; one tagged with both countries shows in both.

**What is remembered:** only two things are saved in the browser (`localStorage`): the selected **country** and your **favourites** (below). The search box, sort, category/type filters, region and the active tab all reset every time the page loads. Nothing about the page state is put in the web address, so reloading always starts fresh (the Marcone logo is not a link, since this is a single page).

**Favourites:** each card has a heart in its top-left corner. Tap it to save the campaign, tap again to remove it. The **Favourites** tab (next to "All campaigns", with a count) lists your saved campaigns for the selected country; they show whatever their status (an expired favourite is badged *Expired*). Favourites are stored per browser/device under the key `marcone-asset-library:favourites` as campaign ids (made from the campaign name), so renaming a campaign in `assets.js` un-favourites it for everyone who had saved it. They are not shared between people or devices.

A link can also be just a string: `"pdfs": ["https://example.com/a.pdf"]`.

**The asset popup.** Each card has one red **View assets** button. It opens a single popup with two views:
- **Assets view:** a list on the left (one button per PDF and email, PDFs first; several of one kind are numbered and use their `label`) and a preview frame on the right showing the first PDF, or the first email if there are no PDFs. Click a button on the left to switch assets. **Open asset** (red) opens the selected PDF or email in a new tab; **Request this** switches the popup to the request view.
- **Request view:** the editable email to ryan.peterson@marcone.com (a short fixed template: greeting, "I would like to request a copy of this marketing campaign for my own use:", the campaign name, blank "Needed by" and "Notes" lines, "Thanks!"). **Go back** returns to the assets view; any edits you made are kept until you close the popup. To change the wording, edit `buildRequest` in `js/mailto.js`.

Some websites refuse to be shown inside a frame (or refuse automated requests), so a preview can come up blank or with an error; **Open asset** always works. PDFs are shown with the browser's built-in viewer; emails are shown sandboxed.

**Search:** the search box looks at every string value on a campaign: name, description, categories, countries, regions, PDF/email labels and links, dates, and any field you add later, plus the text inside PDFs once indexed. Every word typed must match something (partial words work, accents and capitals are ignored). Results rank name matches first, then description, tags and labels, then links and dates, then PDF text. Search runs inside the current view: the selected country, region, category/type filters, and (unless "include expired" is ticked) only live campaigns.

**Active / Upcoming / Archived:** a tag in the top-right corner of each card says **Active** (green), **Upcoming** (amber) or **Archived** (grey). A campaign is Active only when isActive is not false, its start date has passed and its end date has not. Upcoming means isActive is not false and the start date is in the future. Everything else is Archived: isActive: false or ended. The **Status** checkboxes at the top of the Filters panel (Active, Upcoming, Archived) choose which to show: none are ticked by default (every campaign shows), you can tick any combination, and the choice is not remembered. The Favourites tab shows your favourites whatever their status. Upcoming and Archived cards are shown slightly muted.

## The announcement bar
The red bar at the very top is controlled by the `"announcement"` object in `data/assets.js`:

```json
"announcement": {
  "isActive": true,
  "message": "Happy Thanksgiving!",
  "startDate": "2026-11-23T00:00:00",
  "endDate": "2026-11-30T00:00:00",
  "link": "https://mailchi.mp/..."
}
```

| Field | Notes |
|---|---|
| `isActive` | `true` shows the bar (inside its dates); `false` hides it. The quickest off switch. |
| `message` | The text in the bar. |
| `startDate`, `endDate` | **Eastern time (America/New_York)**, whatever time zone the viewer is in, and daylight-saving aware. `"2026-11-23"` means 12:00 am Eastern that day; an `endDate` without a time runs through 11:59:59 pm Eastern. |
| `link` | Optional web address. When filled in, a black **Click here** button appears on the right of the bar. If it is `""`, `null`, missing, or not an `http(s)` address, no button is shown. |

**Scrolling:** on desktop (900px and wider) the red bar stays pinned to the top of the window while you scroll and the grey nav scrolls away; on phones nothing is pinned, to keep the screen free for content.

The bar appears only while `isActive` is `true` and the current moment is between the start and end. Nothing needs re-uploading when the dates pass: a visitor who loads the page after `endDate` simply doesn't see it. Remove the whole object to never show a bar. The admin checker (`admin/index-builder.html`) validates this object too.
## Preview on your PC
Double-click `index.html`. It works straight from disk. (Inter loads from Google Fonts; without internet a system font is used.)

## Add a campaign
1. Copy an entry in `data/assets.js` and edit it. Mind the commas between entries and use double quotes only.
2. **Host the files in the repo (recommended):** give each campaign its own folder under `assets/`, named after the campaign in lowercase with dashes, e.g. `assets/boise-shipout-campaign/`. Put all of that campaign's files there (PDFs, the banner image, anything else) with simple lowercase names and no spaces, and link to them with **relative** paths (no leading slash, so it also works when you double-click `index.html`; Netlify serves them from its CDN on every deploy): `"url": "assets/boise-shipout-campaign/boise-ship-out-branch-flyer.pdf"`. Each new or changed file means a new deploy, and very large files make the project heavy; for those, use an external `https://` link instead, which works just as well.
3. **Optional, for searching inside PDFs:** open `admin/index-builder.html` in Chrome or Edge (needs internet for the PDF reader library), choose the PDF(s), download `search-index.js`, and save it over `data/search-index.js`. The page also checks `assets.js` for mistakes. A PDF used by several campaigns is read once and found from all of them. Emails are searched by campaign name, description and category only.
4. Double-click `index.html` and check it.
5. **Date the build:** set `"buildDate"` in `data/assets.js` `settings` to today (`"2026-11-25"`). It appears in the page footer as "Build 2026-11-25", so you can tell which version is live.
6. **Publish:** drag the zip (below) or the whole project folder onto your Netlify Drop site (same site keeps the address). Drop replaces everything, so the upload must contain every file, including everything under `assets/`.

## The Netlify zip
`marcone-marketing-asset-library-<buildDate>.zip` (next to this folder) is the ready-to-upload package. It contains only what the site needs, with `index.html` at the top level: `index.html`, `favicon.ico`, `logo.svg`, `app.css`, `data/` (2 files), `js/` (4 files), the 4 CSS files in `ui/`, and everything under `assets/`. It leaves out this README, `admin/` (the checker and index-builder tools) and the style-guide pages, so those stay private on your PC. To make a new zip after changing anything, update `buildDate`, then ask Claude to rebuild it (or zip those same files yourself with `index.html` at the top level of the archive). The `assets/` folder (your hosted PDFs and images, one folder per campaign) is included in the zip.

## Notes and limits
- Status is worked out in the viewer's browser from today's date, so a scheduled campaign appears and an expired one disappears without a re-upload.
- Scanned PDFs have no text layer; they are found by name, description and category only. The index builder says when this happens.
- **Mailchimp links** of the form `us16.admin.mailchimp.com/reports/show?id=...` are admin report pages that need a Mailchimp login. Use each campaign's public archive ("view in browser", `mailchi.mp/...`) URL for staff without access.
- A Netlify Drop site is reachable by anyone with the link. The page is marked `noindex`, but do not put confidential material here without access protection.
- The request email opens the user's email app prefilled; the dialog's **Copy text** covers webmail.
- **Header and announcement bar:** the top of the page copies the myMarcone header layout: an optional red **announcement bar** (message on the left, optional black "Click here" pill on the right), then a grey nav bar with the Marcone logo on the left (not a link, since this is a single page) and Facebook, Instagram and LinkedIn as white outline icons in dark circles on the right. To change a social link, edit the three `<a href>` values in the `<nav class="mu-social">` block in `index.html`.
- **Control heights:** every standalone control (buttons, search, sort, the US/Canada and All/Favourites toggles, region pills, form inputs, popup buttons) is the same height, set once as `--control-height` (2.75rem) in `ui/tokens.css`. Controls inside a campaign card (View assets, heart, Active/Archived tag) keep their own sizes because space there is limited.
- The site is light-theme only. The footer shows just the copyright line.
- Moving to a CMS later (Strapi or similar): export the same `assets.js` structure and the site needs no changes.

## Optional sign-in screen (smoke screen)

`data/assets.js` has an `"access"` block. Leave `"enabled": false` for no sign-in. To switch on a Microsoft 365 sign-in screen:

1. In the Microsoft Entra admin center, register an app: single organization only, platform **Single-page application**, redirect URI = your site address (for example `https://your-site.netlify.app/`).
2. Copy its **Application (client) ID** and **Directory (tenant) ID** into `clientId` and `tenantId`, and set `"enabled": true`.
3. Redeploy. Visitors see only a "Sign in with Microsoft" screen until they sign in with an account from your tenant. A "Sign out" link appears in the footer afterwards.

This only deters casual visitors. The PDFs, images and `data/assets.js` stay public files that anyone with the exact address can open, and a browser-side check can be bypassed. It does nothing when `index.html` is opened from disk (file://). Netlify's own site-wide sign-in (SAML) is the way to protect every file.

## Keywords from PDFs and emails (import step)

`admin/index-builder.html` is the import step for searchable content. For every PDF it reads the text and extracts a **keyword list** (most-used meaningful words and repeated two-word phrases, filler words removed). For every email link in `data/assets.js` it reads the email's text and extracts keywords too. Both are saved into `data/search-index.js` (`files` for PDFs by file name, `emails` for email links by address) and the site searches them: a keyword match ranks above the same word found only in the body text.

1. Open `admin/index-builder.html` in a browser (needs internet for the PDF reader library).
2. Step 2: choose your PDFs (or the `assets` folder). Step 3: press **Fetch all email pages**. Public Mailchimp archive pages (mailchi.mp) are read directly when the browser allows it; if it is blocked (usually it is), open the email, save the page (Ctrl+S) and use **Choose saved copy**. Links that need a Mailchimp login can only be done with a saved copy.
3. Step 4: download `search-index.js` into the `data` folder, replacing the old one, then redeploy.
Run it again whenever you add or change a campaign's PDFs or emails.