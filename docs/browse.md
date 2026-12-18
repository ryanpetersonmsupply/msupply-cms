# Three ways to browse

Every file can be reached three ways. They are all the same library, filtered differently.

| Page | URL | Shows |
|---|---|---|
| Home | `/` | the verticals, the business units under each, and the vendors with files |
| Vertical | `/category/appliance`, `/category/plumbing` | everything in that vertical: every brand under it plus the vendor-owned files |
| Business unit | `/brand/marcone-plumbing`, `/brand/plumbmaster` | that brand's own files, its theme and logo, its countries, and its Archived view |
| Vendor | `/vendor/ge-plumbing` | every file that carries that vendor, whoever it belongs to |

A file that names several vendors appears on each of their vendor pages, so searching for one vendor brings back all of
its files.

## Who owns a file
- **A brand owns it**: the usual case. It lists under that brand, and under the brand's vertical.
- **A vendor owns it**: a flyer for a product that is not ours (a GE water heater guide). Give it the vendor and no
  brand. It lists on the vendor page and on the vertical page, not under any of our brands.
- **Both**: a brand promoting a vendor's product. Give it the brand and the vendor; it lists in all three places.

A vendor is optionally tied to a vertical and to a brand. That tie decides which admins can see it, and where it is
offered in the pickers.

## Country and regions
Every brand states the countries it operates in: Marcone Appliance Parts is in the United States and Canada, Marcone
Plumbing only in the United States. At least one is required, and the admin refuses to save a brand without one.

The country sits **above** the results as its own selector, not among the filters. A brand in one country shows that
country as a label with nothing to pick. A brand in two shows All countries, United States and Canada.

Regions live under the country, in the filters sidebar:

| Country | Regions |
|---|---|
| United States | Northeast, Southeast, Midwest, Southwest, Northwest |
| Canada | West, Prairies, Ontario, Quebec, East |

Picking a country narrows the region list to that country's regions, and drops a region you had picked in the country
you just left. A region is stored as a tag on the file, so the Regions group and the Tags group are the same mechanism
shown apart: Tags holds everything that is not a region or a country.

A file with no country applies to every country its brands operate in, which is how the old campaign library behaved.

The selection travels in the URL (`?country=CA&tag=Quebec`), so a filtered view can be shared.

## Filters
A vertical or vendor page has one extra filter, **Brand**, since it lists files from several brands. The Archived view
stays on the brand pages, because a brand decides whether it keeps old files visible.