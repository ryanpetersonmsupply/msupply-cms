# Three ways to browse

Every file can be reached three ways. They are all the same library, filtered differently.

| Page | URL | Shows |
|---|---|---|
| Home | `/` | a light header with the full-colour msupply logo, then a hero that fills the rest of the window and holds the cards. The title and a toggle share one short row, so about 18 cards fit on a laptop screen. The toggle switches the cards between verticals (`?by=vertical`), brands (the default) and vendors (`?by=vendor`). A brand card shows its logo, its vertical and its number of live files. Brands and vendors are ordered by vertical, then name |
| Vertical | `/vertical/appliance`, `/vertical/plumbing` | everything in that vertical: every brand under it plus the vendor-owned files |
| Business unit | `/brand/marcone-plumbing`, `/brand/plumbmaster` | that brand's own files, its theme and logo, and its countries |
| Vendor | `/vendor/ge-plumbing` | every file that carries that vendor, whoever it belongs to |
| Standards | `/ui` | every UI element, in the mSupply theme or any brand's (`?theme=plumbmaster`), for review. Only with `SHOW_UI_LINK=true`, otherwise not found. The earlier address, `/brand/standards`, goes on to it, so no brand can use the slug `standards` |

The hero image is `apps/web/public/home-hero.webp`, a warehouse photo. To change it, replace that file. The navy tint that
keeps the white text readable and the cards clear is the gradient in `.home-hero::before` in `apps/web/src/app.css`. The
photo stays in place while the cards scroll over it.

A vertical card shows its **Icon** (on the Category in the admin; HVAC, Plumbing and Appliance come from `seed/brands.json`).

A file that names several vendors appears on each of their vendor pages, so searching for one vendor brings back all of
its files.

## Who owns a file
- **A brand owns it**: the usual case. It lists under that brand, and under the brand's vertical.
- **A vendor owns it**: a flyer for a product that is not ours (a manufacturer's own catalog). Give it the vendor and no
  brand. It lists on the vendor page and on the vertical page, not under any of our brands.
- **Both**: a brand promoting a vendor's product. Give it the brand and the vendor; it lists in all three places.

A vendor is optionally tied to a vertical and to a brand. That tie decides which admins can see it, and where it is
offered in the pickers.

## Country and regions
Every brand states the countries it operates in: Marcone Appliance Parts is in the United States and Canada, Marcone
Plumbing only in the United States. At least one is required, and the admin refuses to save a brand without one.

The country sits **above** the results as its own selector, not among the filters, and it is drawn **only when this page
actually holds files for more than one country**. Marcone Plumbing sells in the United States alone, so its page has no
country bar at all. A vendor covers the countries of the brand it is tied to, or else of the brands in its vertical.

**Regions** are a collection of their own in Strapi, each tied to one country: Northeast, Southeast, Midwest, Southwest and
Northwest in the United States; West, Prairies, Ontario, Quebec and East in Canada. Files point at regions. The sidebar
draws them as one group, **Sales Regions**, in the collection's own order, without naming a country, and only for regions
that have files. Picking a country above the results narrows the regions to that country, and switching country drops a
region you had picked in the other one. The filter is `?region=southwest,ontario`.

There is no "National" tag: a file with a country and no region covers the whole country. A file with a region also counts
for that region's country. The country bar is worked out from the page as it first loads, so ticking a region never makes it
disappear.

A file with no country applies to every country its brands operate in, which is how the old campaign library behaved.

The selection travels in the URL (`?country=CA&region=quebec`), so a filtered view can be shared.

## Status, department and tags
- **Status** (`?status=upcoming`): **Active**; **Upcoming**, a published file whose start date is still ahead; **Archived**,
  ended or archived. With nothing picked the list shows all three in that order. An upcoming file can be opened and
  downloaded: keep a file in draft until people may see it.
- Dates are days in Eastern time (`LIBRARY_TIME_ZONE` in `packages/shared/src/dates.ts`) and read the same for every visitor.
- **Department** (`?department=Sales`): the tags with **Department** turned on in the admin. HR, Marketing, Sales, Operations,
  Customer Service and Branch are set up from `seed/tags.json`.
- **Tags** (`?tag=Flyer`): every other tag. The old asset types (Flyer, Brochure, Industry ...) are tags now.

A group shows only the choices that have files on the page.

## Opening a file
Every file has a **content type**: **PDF** or **Email** (an email is stored as kind `link` and holds the web address of
the sent email, such as a Mailchimp page).

Clicking a card (its cover, its title or View) opens the file in a dialog over the list, emails included. The left pane,
on a shaded background and divided from the copy by a border, shows the content itself: a PDF's pages, small and one at
a time with round arrows, or an email loaded live in a frame. When a file holds more than one thing (a PDF and its
emails, or an English and a French email) a toggle above the preview lists every one of them.

The right pane holds the copy and the actions for whatever the toggle shows:

- an email: **Open in new tab**;
- a PDF: **Open flipbook** (the flip-through viewer over the whole window; Close or Escape returns to the dialog as it
  was) and **Download PDF**.

The preview pane is always tall enough for a letter page (8.5 x 11), so the dialog keeps one size. Clicking the page does
nothing: only **Open flipbook** opens the flipbook.

At the bottom, one at each end, two round icons: **copy** copies the share link, **?** opens "Ask about this file".

Some senders refuse to be shown inside another site's frame. The dialog then says so, and Open in new tab still works.

The flipbook is as tall as the window allows: the page thumbnails sit in a scrolling column on the left (a strip under
the controls on a phone), and only one row of controls (arrows, page number box, zoom) sits under the book. Resizing the
window resizes the book. On a file's own page the description and email links come after the book, not before it.

The open file is in the URL (`?asset=<slug>&p=3`), so Back closes it and the view can be shared. A file still has its
own page at `/brand/:brand/assets/:slug` for links shared before.

**On a phone there is no dialog**: a PDF opens on its own, and a file that is a single email opens that email.

Icon-only buttons (arrows, copy, ?, close, back) are circles; buttons with words are fully rounded pills.

## Filters
**Content type** (PDF, Email) is the first group in the sidebar. It appears only when the page holds both kinds, and
travels in the URL as `?content=pdf` or `?content=email`. A PDF that also carries emails counts as a PDF.

A vertical or vendor page has one extra filter, **Brand**, since it lists files from several brands.

**Archived files are listed everywhere**, after the current ones and with an Archived badge. That covers files ticked
Archived and files whose end date has passed. The **Status** filter narrows the list to Active or Archived
(`?status=active`); it appears when the page has something archived. Drafts and files that have not started yet are never
public, so to take a file off the site, set it back to draft.

A file with no cover shows the icon of one of its **tags** (Flyer before Sales: departments come last).
