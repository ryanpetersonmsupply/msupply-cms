# Admin guide: from upload to published

For admins who manage a brand's library. Everything happens in the Strapi admin at `/admin`. The goal is upload to publish in under 5 minutes.

## Upload a new file
1. **Content Manager > Asset > Create new entry.**
2. **Brands**: pick the brand(s) it should appear under (a file can be in more than one).
3. **Display name** (this becomes the web address and cannot be changed later), **Description**, **Vendor** and **Tags** (the department, such as Sales or Branch, and what the file is, such as Flyer). Pick from the lists; add a new one in its own collection if needed.
4. **Kind**: `pdf` for a file, `link` for an email or web link. For a PDF, drag it into **Pdf**; for links, add rows under **Links** (label, address, and optionally paste the email text so it is searchable).
5. Leave **Publish status** as `draft` and **Save**. Drafts are never public.
6. Wait a minute: the system reads the PDF (text, part numbers), renders the pages and makes the cover. Reopen the asset (see **Processing status**): `Page count` fills in and the cover shows on the site. If it fails, the upload is kept; try again or tell the platform owner.

## Review, then publish
- Check the name, vendor and tags. Replace the cover by uploading an image into **Cover image** if page 1 is not right. A file with no cover shows the **Icon** of one of its tags, which you can change under **Tag**.
- **Skus** lists the part numbers found; edit the list if something is wrong.
- Set **Start date** and **End date** if it should appear or disappear on its own (both optional).
- Set **Publish status** to `published` and **Save**. The live status shows Draft, Scheduled, Live, Expired or Archived. A published file with a later start date is public straight away, marked **Upcoming**; leave it in draft if nobody may see it yet.

## Replace a file and keep the link
Open the asset, upload the new PDF into **Pdf** and Save. The web address stays the same, text, part numbers and cover are rebuilt, and the previous version is kept in storage but not shown.

## Archive or delete
- **Archive**: tick **Archived** and Save. The file stays on the site with an Archived badge, listed after the current ones. The same happens on its own when the end date passes.
- **Take it off the site**: set **Publish status** back to `draft`.
- **Delete**: delete the entry. Its old link then shows "No longer available" with a link back to the library.

## Share a link
Every file has a clean address: `https://<site>/brand/<brand>/assets/<name>`. In the viewer, "Copy link" copies it including the current page. Pasting it into Teams or email shows the title and cover.

## Brand page, logos and countries
Under **Brand** you can edit a brand's tagline, and **Theme**: one field per color, picked from a color picker or typed as a hex code. An empty field keeps the standard color.

**Tags** are one shared list and sit on files, not on brands. A brand page offers the tags its files carry.

**Two logos.** **Logo** is the one for light backgrounds, used in the page hero. **Logo on dark** is the light-ink version, used in the dark header bar. A brand with no dark version shows its name in the header instead; nothing is ever put on a white patch to force a logo to work.

**Countries** is required: pick United States, Canada, or both. It drives the selector above the results on the public page, and the regions offered under it. A brand with no country cannot be saved.

**Regions** are their own collection. Each **Region** (Southwest, Quebec) belongs to one country, and is shown in the pickers as `Canada / Quebec`. On an asset, pick the regions it is for; leave them empty when it covers the whole country. To add a region, create it under **Region** and pick its country; **Sort order** sets its place in the filters.

## Can't find what you need: contacts
Every page has a "Can't find what you need?" button at the bottom of the filters, and every file page has "Ask about this file". Both open a full-screen form, and the Open email button hands the visitor's own mail app a message that is already filled in. Nothing is stored: the reply thread lives in the contact's inbox.

Who it is addressed to comes from **Contact**, under each **Category** (vertical). A contact has an email, a name, an optional title and an optional photo, which the form shows so the visitor knows who they are writing to. The seed creates the first one from `seed/admins.json`. Being a contact gives no access. To change who a vertical writes to, open the vertical and pick another contact. If a vertical has none, the `CONTACT_EMAIL` setting is used, and if that is empty too the form says no contact is set.

## Wording of the site
**Site text** holds the standard wording: headings, buttons, messages, filter names. Search for the words you see on the site, change **Text** and Save; it shows on the next page load. **Section** and **Note** say where it appears. Leave **Key** alone, the site finds the text by it. Words in curly braces, like `{count}`, are filled in by the site. Only super admins see this collection unless a role is given access to it.

A brand's own copy (tagline, description) is on the **Brand**, not here.

## Visitor requests
**User request** holds anything stored through the API (the route is still there for later). The contact form above does not write to it. Open an entry, set the status (new, in progress, done, spam) and add an admin note. You only see requests for your own brands.

## Verticals and business units
Each brand sits under a vertical (Appliance or Plumbing). When you create an asset, pick the **Category** (vertical) and **Brands**; the brand list shows the vertical first, for example `Appliance / Marcone Appliance Parts`. You only see the verticals and brands you were assigned. The admin assigns them under **Brand access** (`docs/tenancy.md`).

On an asset, **Countries** says where that file applies. Leave it empty and it applies everywhere its brands operate, which is usually what you want for a national flyer.

## Vendors
A **Vendor** is a company whose files we carry (GE Plumbing, Whirlpool, Delta). On an asset, add every vendor the file is about: someone searching that vendor then finds all of its files. A vendor can also **own** a file: a flyer for a product that is not ours. Give it the vendor, leave **Brands** empty, and pick the **Category** (vertical). It then shows on the vertical page and the vendor page, not under one of our brands.

Vendors are optionally tied to a vertical and to a brand. That tie is what lets a Plumbing admin see a Plumbing vendor and keeps Appliance out of their way.

## Product phrases (keywords)
After a PDF is read, the system fills in **Keywords**: phrases it found in the file, such as "4ft drain hose" or "50gal electric water heater". They are searched like the name and description, and you can add or remove your own. A search for "4 ft drain hose" and one for "4ft drain hose" find the same file.