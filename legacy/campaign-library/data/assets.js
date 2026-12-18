// DATABASE for the Marketing Asset Library. Edit this file to add or change campaigns.
// Keep the 'window.MARCONE_CATALOG =' start and the final semicolon. Everything between is plain JSON:
// commas between items, double quotes only, true/false without quotes.
//
// "settings.buildDate" (YYYY-MM-DD) is shown in the page footer as "Build <date>". Update it each time you publish
// so you can tell at a glance which version of the site is live.
//
// "access" is an optional Microsoft 365 sign-in screen in front of the whole page. It is a smoke screen to put off casual visitors,
//   NOT real security (the PDFs and this file are still public web files). To turn it on, set enabled to true and fill in the two values
//   from your Entra ID app registration (a single-organization "Single-page application" whose redirect address is this site's address):
//   clientId  the Application (client) ID    tenantId  the Directory (tenant) ID. Leave enabled false (or the ids empty) = no sign-in.
//   It only works from a web address (https://...), not when index.html is opened from disk.
//
// "announcement" controls the red bar at the very top of the page:
//   isActive   true/false. false hides the bar (the quickest off switch).
//   message    the text shown in the bar.
//   startDate  when it starts showing, EASTERN TIME (America/New_York) whatever time zone the viewer is in. "2026-11-23" or "2026-11-23T08:00:00".
//   endDate    when it stops showing, also Eastern time. A date without a time ("2026-11-27") runs through the end of that day.
//   link       optional web address. When it is filled in, a black "Click here" button appears on the right of the bar.
//              Leave it as "" or null (or remove it) and no button is shown. Only http(s) addresses are used.
//
// "locations" lists each country and the regions that belong to it. Add a country or region here first,
// then use its exact name on campaigns.
//
// Each campaign (an entry in "assets"):
//   id          (required, every campaign) the campaign's web-address id: the slug of its name (lowercase, words joined by dashes), e.g. "sacramento-ship-out-branch".
//               Share a link with ?id=<id> on the end (index.html?id=sacramento-ship-out-branch) to open that campaign's popup.
//               Keep an id the same once you have shared it, even if the name changes. Must be unique. Missing or invalid ids are reported by the checker in admin/index-builder.html.
//   name        (required) text shown as the title
//   description (optional) short text under the title
//   startDate   (optional) when it becomes visible, e.g. "2026-09-01" or "2026-09-01T08:00:00". Leave out = visible now.
//               For an email-only campaign with no endDate, the card shows this as the send date ("Sent Oct 30, 2026"),
//               and once that date has passed the campaign is Archived. Add an endDate to keep an email Active until then.
//   endDate     (optional) when it stops being visible. Leave out = no end date.
//   isActive    true/false. false = archived (it moves to the Archived tab). Campaigns that have ended also show under Archived.
//   categories  list of free text, e.g. ["Flyer"]. New categories appear in the filters automatically.
//   countries   list of countries from "locations", e.g. ["US"]. Empty list = applies to every country.
//   regions     list of regions from "locations", e.g. ["Southwest", "Midwest"]. Leave the field out (or []) = ALL regions of its countries.
//   pdfs        list of PDFs:   [ { "label": "Front page", "url": "https://..." }, ... ]   (label is optional)
//   emails      list of emails: [ { "label": "Send 1", "url": "https://..." }, ... ]        (label is optional)
//   image       (optional) a picture for the campaign card: a web address, or a path to a hosted file. Leave it out = the PDF/email icon is shown.
//   A campaign needs at least one PDF or one email. It can have several of each.
//
// HOSTED FILES: keep each campaign's files together in its own folder under assets/, named after the campaign, e.g.
//   assets/boise-shipout-campaign/boise-ship-out-branch-flyer.pdf   and   assets/boise-shipout-campaign/boise-ship-out-branch-banner.png
// and link to them with relative paths (no leading slash), as in the Boise campaign below.
window.MARCONE_CATALOG = {
  "settings": {
    "siteTitle": "Marcone Marketing Asset Library",
    "requestEmail": "ryan.peterson@marcone.com",
    "requestSubjectPrefix": "Asset request",
    "buildDate": "2026-11-25"
  },

  "access": {
    "enabled": false,
    "clientId": "",
    "tenantId": ""
  },

  "announcement": {
    "isActive": true,
    "message": "Happy Thanksgiving!",
    "startDate": "2026-11-23T00:00:00",
    "endDate": "2026-11-30T00:00:00",
    "link": "https://upload.wikimedia.org/wikipedia/commons/d/d0/Male_north_american_turkey_supersaturated.jpg?utm_source=commons.wikimedia.org&utm_campaign=index&utm_content=thumbnail_unscaled"
  },

  "locations": {
    "US":     ["Southwest", "Northeast", "Midwest", "Southeast", "Northwest"],
    "Canada": ["West", "Prairies", "Ontario", "Quebec", "East"]
  },

  "assets": [
    {
      "id": "mymarcone-next-canada-customer-beta-launch",
      "name": "myMarcone NEXT Canada Customer Beta Launch",
      "description": "Canadian customers are invited to join the myMarcone NEXT beta starting November 6, 2026, sent in English and French. Use the English email everywhere outside Quebec and the French email for Quebec. Sign in at my-beta.marcone.com with your existing myMarcone credentials; the old site stays at my.marcone.com during the beta.",
      "startDate": "2026-11-06T00:00:00",
      "isActive": true,
      "categories": ["Industry", "Digital"],
      "countries": ["Canada"],
      "image": "assets/mymarcone-next-canada-customer-beta-launch/mymarcone-next-canada-customer-beta-launch-banner-en.png",
      "pdfs": [],
      "emails": [
        { "label": "English", "url": "https://us16.campaign-archive.com/?u=302cf3a77f8721f57709305ac&id=3e7fa024e6" },
        { "label": "French (Quebec)", "url": "https://us16.campaign-archive.com/?u=302cf3a77f8721f57709305ac&id=ba5833339b" }
      ]
    },

    {
      "id": "mymarcone-next-customer-beta-launch",
      "name": "myMarcone NEXT Customer Beta Launch",
      "description": "Customers are invited to join the myMarcone NEXT beta starting November 6, 2026. Sign in at my-beta.marcone.com with your existing myMarcone credentials. myMarcone NEXT is a rebuild of myMarcone for every screen, and the old site stays at my.marcone.com during the beta.",
      "startDate": "2026-11-06T00:00:00",
      "isActive": true,
      "categories": ["Industry", "Digital"],
      "countries": ["US"],
      "image": "assets/mymarcone-next-customer-beta-launch/mymarcone-next-customer-beta-launch-banner.png",
      "pdfs": [],
      "emails": [{ "url": "https://mailchi.mp/d8dd9f49e955/youre-invited-to-join-the-mymarcone-next-beta" }]
    },

    {
      "id": "houston-ship-out-branch",
      "name": "Houston Ship Out Branch",
      "description": "Marcone Houston-Vantage is now a full ship-out location: order by 1:30 p.m. CT for next-day delivery, get DoorDash delivery within 20 miles of the branch, or pick up 24/7 from will call and lockers. Same account, same pricing.",
      "startDate": "2026-11-30T00:00:00",
      "endDate": "2026-12-14T23:59:59",
      "isActive": true,
      "categories": ["Branch", "Operations"],
      "countries": ["US"],
      "regions": ["Southwest"],
      "image": "assets/houston-ship-out-branch/houston-ship-out-branch-cover.jpg",
      "pdfs": [{ "label": "Flyer", "url": "assets/houston-ship-out-branch/houston-ship-out-branch-flyer.pdf" }],
      "emails": [{ "url": "https://us16.campaign-archive.com/?u=302cf3a77f8721f57709305ac&id=eec11c1727" }]
    },

    {
      "id": "2026-install-flyer",
      "name": "2026 Install Flyer",
      "description": "Install parts price list, good through December 31, 2026: appliance cords, washer and dishwasher hoses, gas connectors, vent kits, disposers, ice maker hookups and more. Use promo code INSTALL26.",
      "startDate": "2026-06-01T00:00:00",
      "endDate": "2026-12-31T23:59:59",
      "isActive": true,
      "categories": ["Flyer", "Sales"],
      "countries": ["US"],
      "image": "assets/2026-install-flyer/2026-install-flyer-cover.jpg",
      "pdfs": [{ "label": "Flyer", "url": "assets/2026-install-flyer/2026-install-flyer.pdf" }],
      "emails": []
    },

    {
      "id": "r600a-in-stock",
      "name": "R600a In Stock",
      "description": "ChemPenn R-600a refrigerant is in stock and ready to ship, with next-day delivery to 93% of the U.S. Featured product 111032 plus aerosol valve adapter and critical charge measuring system accessories.",
      "startDate": "2026-08-13T00:00:00",
      "isActive": true,
      "categories": ["Flyer", "Sales"],
      "countries": ["US"],
      "image": "assets/r600a-in-stock/r600a-in-stock-cover.jpg",
      "pdfs": [{ "label": "Flyer", "url": "assets/r600a-in-stock/r600a-in-stock-flyer.pdf" }],
      "emails": []
    },
    {
      "id": "holiday-shipping-update",
      "name": "Holiday Shipping Update",
      "description": "Holiday shipping schedule and cutoff reminders for US customers, good November 1, 2026 through January 7, 2027.",
      "startDate": "2026-11-01T00:00:00",
      "endDate": "2027-01-07T23:59:59",
      "isActive": true,
      "categories": ["Operations"],
      "countries": ["US"],
      "pdfs": [{ "label": "Flyer", "url": "assets/holiday-shipping-update/holiday-shipping-update-flyer.pdf" }],
      "emails": []
    },
    {
      "id": "canada-holiday-shipping-update",
      "name": "Canada Holiday Shipping Update",
      "description": "Holiday shipping schedule and cutoff reminders for Canadian customers (English and French), good November 1, 2026 through January 7, 2027.",
      "startDate": "2026-11-01T00:00:00",
      "endDate": "2027-01-07T23:59:59",
      "isActive": true,
      "categories": ["Operations"],
      "countries": ["Canada"],
      "pdfs": [{ "label": "Flyer (EN/FR)", "url": "assets/canada-holiday-shipping-update/canada-holiday-shipping-update-flyer-en-fr.pdf" }],
      "emails": []
    },
    {
      "id": "reliable-outage-email",
      "name": "Reliable Outage Email",
      "description": "The same email sent October 30, 2026 in two languages: English for customers across Canada (use it outside Quebec) and French for Quebec.",
      "startDate": "2026-10-30T00:00:00",
      "isActive": true,
      "categories": ["Industry"],
      "countries": ["Canada"],
      "pdfs": [],
      "emails": [
        { "label": "English", "url": "https://mailchi.mp/marcone.com/marcone-is-your-trusted-distributor-for-your-replacement-part-needs" },
        { "label": "French (Quebec)", "url": "https://mailchi.mp/marcone.com/marcone-est-votre-distributeur-de-confiance-pour-vos-besoins-en-pices-de-rechange" }
      ]
    },
    {
      "id": "sacramento-ship-out-branch",
      "name": "Sacramento Ship Out Branch",
      "description": "Marcone Sacramento now ships direct: order by 1 p.m. PT for same-day shipping, get DoorDash delivery within 20 miles of the branch, or pick up 24/7 from will call and lockers. Same account, same pricing.",
      "startDate": "2026-10-05T00:00:00",
      "endDate": "2026-10-19T23:59:59",
      "isActive": true,
      "categories": ["Branch", "Operations"],
      "countries": ["US"],
      "regions": ["Southwest"],
      "image": "assets/sacramento-ship-out-branch-campaign/sacramento-ship-out-branch-banner.png",
      "pdfs": [{ "label": "Flyer", "url": "assets/sacramento-ship-out-branch-campaign/sacramento-ship-out-branch-flyer.pdf" }],
      "emails": [{ "url": "https://mailchi.mp/dd726dc4c9b3/marcone-sacramento-now-ships-direct" }]
    },
    {
      "id": "boise-ship-out-branch-campaign",
      "name": "Boise Ship Out Branch Campaign",
      "description": "Marcone Boise now ships direct: order by 3 p.m. MT for next-day delivery, get DoorDash delivery within 20 miles of the branch, or pick up 24/7 from will call and lockers. Same account, same pricing.",
      "startDate": "2026-10-26T00:00:00",
      "endDate": "2026-11-09T23:59:59",
      "isActive": true,
      "categories": ["Branch", "Operations"],
      "countries": ["US"],
      "regions": ["Northwest"],
      "image": "assets/boise-shipout-campaign/boise-ship-out-branch-banner.png",
      "pdfs": [{ "label": "Flyer", "url": "assets/boise-shipout-campaign/boise-ship-out-branch-flyer.pdf" }],
      "emails": [{ "url": "https://mailchi.mp/510be7b1f058/marcone-boise-now-ships-direct-13407233" }]
    },

  ]
};
