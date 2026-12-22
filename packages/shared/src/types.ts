// Shapes returned by the public API (apps/cms) and consumed by apps/web. One place so both sides agree.
import type { BrandAttribute, BrandThemeTokens, ThemePreset } from "./theme";
import type { LiveStatus, StatusCounts } from "./live-status";

/** GET /api/site-text: the wording of the public site by key, and whether the home page shows the Brand UI button (demo only) */
export interface ApiSiteText {
  data: Record<string, string>;
  meta: { uiLink: boolean };
}

export interface ApiMedia {
  url: string;
  width?: number | null;
  height?: number | null;
  alt?: string | null;
}

export interface ApiBrand {
  slug: string;
  name: string;
  displayName: string;
  tagline?: string | null;
  description?: string | null;
  siteTitle?: string | null;
  /** the logo for light backgrounds (dark ink) */
  logo?: ApiMedia | null;
  /** the logo for dark backgrounds (light ink). Absent means no logo is shown there. */
  logoOnDark?: ApiMedia | null;
  favicon?: ApiMedia | null;
  themePreset: ThemePreset;
  /** the brand's own colors, on top of the preset */
  theme: BrandThemeTokens;
  /** countries the brand operates in, at least one. Drives the high-level country selector. */
  countries: ApiCountryRef[];
  /** the master category the brand sits under (Appliance, Plumbing ...) */
  category?: { slug: string; name: string; sortOrder?: number } | null;
  /** who requests from this brand go to (the vertical's contact) */
  contact?: ApiContact | null;
  attributes: BrandAttribute[];
  noindex: boolean;
  /** files under the brand, archived ones included; only in the list of brands */
  count?: number;
}

/** Who a vertical's requests go to. Mirrors an admin user in Strapi. */
export interface ApiContact {
  email: string;
  firstName: string;
  lastName?: string | null;
  /** job title, shown under the name */
  title?: string | null;
  photo?: ApiMedia | null;
}

/** A country as it travels through the API ("US" / "United States"). */
export interface ApiCountryRef { code: string; name: string }

/** A part of one country: Ontario in Canada, Southwest in the United States. */
export interface ApiRegion { slug: string; name: string; country: ApiCountryRef }

export interface ApiFacet { value: string; label: string; count: number }
export interface ApiRegionFacet extends ApiFacet { country: ApiCountryRef }
export interface ApiFacets { vendors: ApiFacet[]; departments: ApiFacet[]; tags: ApiFacet[]; regions: ApiRegionFacet[]; brands: ApiFacet[]; countries: ApiFacet[]; contentTypes: ApiFacet[] }

/**
 * Content type as people see it: "pdf" or "email". An email is stored as kind "link" (no data migration), so this is the
 * one place that maps between the two. The filter travels in the URL as ?content=pdf,email.
 */
export type ContentType = "pdf" | "email";
export const CONTENT_TYPES: { value: ContentType; label: string }[] = [{ value: "pdf", label: "PDF" }, { value: "email", label: "Email" }];
export const contentTypeOf = (kind: string | null | undefined): ContentType => (kind === "link" ? "email" : "pdf");

export interface ApiVendorRef { name: string; slug: string }
export interface ApiBrandRef { name: string; slug: string }

/** A vendor (GE Plumbing, Whirlpool ...): a company whose files the library carries. Optionally tied to a vertical and/or a brand. */
export interface ApiVendor {
  slug: string;
  name: string;
  category?: { slug: string; name: string } | null;
  brand?: { slug: string; displayName: string } | null;
  /** the brands it goes with: the one it is tied to, and those of the files that carry it */
  brands: { slug: string; displayName: string }[];
  /** files that carry this vendor, archived ones included */
  count: number;
}

/** What a vertical page or a vendor page shows above its list. */
export interface ApiScope {
  kind: "brand" | "category" | "vendor";
  slug: string;
  name: string;
  description?: string | null;
  category?: { slug: string; name: string } | null;
  brands: { slug: string; displayName: string }[];
  /** who requests from this page go to */
  contact?: ApiContact | null;
  /** countries covered by this page's files, for the country selector */
  countries: ApiCountryRef[];
}

export interface ApiLink { label?: string | null; url: string }

export interface ApiAssetCard {
  slug: string;
  displayName: string;
  description?: string | null;
  kind: "pdf" | "link";
  /** vendors that own or are featured in this asset (a flyer can carry several, so a search for one finds all their files) */
  vendors: ApiVendorRef[];
  /** brands the asset is shown under (none for a flyer owned only by a vendor) */
  brands: ApiBrandRef[];
  /** product phrases pulled from the file name and text ("4ft drain hose"); searched like any other field */
  keywords: string[];
  /** tags marked as a department in the admin (Sales, Branch) */
  departments: string[];
  /** every other tag (Flyer, Digital) */
  tags: string[];
  /** countries the file applies to, those of its regions included. Empty means every country the brand operates in. */
  countries: string[];
  regions: ApiRegion[];
  cover?: ApiMedia | null;
  /** the icon of one of its tags, shown when there is no cover */
  defaultIcon?: ApiMedia | null;
  pageCount?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  liveStatus: LiveStatus;
  links: ApiLink[];
  /** present when the result came from a search */
  hits?: ApiSearchHit[];
}

export interface ApiAssetDetail extends ApiAssetCard {
  /** original PDF (download) */
  pdfUrl?: string | null;
}

export interface ApiSearchHit {
  page: number;
  snippet?: string | null;
  kind: "sku" | "text";
}

export interface ApiPageManifest {
  pageCount: number;
  /** page image URLs; index 0 is page 1. `large` is the zoom size. */
  pages: { page: number; src: string; thumb: string; large: string; width: number; height: number }[];
}

export interface ApiList<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    pageSize: number;
    facets?: ApiFacets;
    /** counts for the status filter */
    statusCounts?: StatusCounts;
  };
}

export interface ApiUnavailable {
  unavailable: true;
  reason: "not_found" | "archived" | "expired" | "deleted";
}

export const USER_REQUEST_TYPES = ["asset_request", "quote", "new_asset", "other"] as const;
export type UserRequestType = (typeof USER_REQUEST_TYPES)[number];

/** What the request form sends to POST /api/brands/:brand/requests */
export interface ApiUserRequestInput {
  requestType: UserRequestType;
  email: string;
  message: string;
  name?: string;
  company?: string;
  phone?: string;
  /** slug of the asset the request is about, when sent from an asset page */
  assetSlug?: string;
  pageUrl?: string;
  /** hidden "honeypot" field: must stay empty (bots fill it in) */
  website?: string;
}

export interface ApiCategory {
  slug: string;
  name: string;
  /** shown above the name on its home page card */
  icon?: ApiMedia | null;
  description?: string | null;
  sortOrder?: number;
  brands: { slug: string; displayName: string }[];
  vendors?: { slug: string; name: string }[];
  contact?: ApiContact | null;
  /** files in the vertical, archived ones included: its own, its brands' and its vendors' */
  count: number;
}
