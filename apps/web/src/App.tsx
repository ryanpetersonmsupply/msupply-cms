import { Navigate, RouterProvider, createBrowserRouter, useLocation } from "react-router-dom";
import { BrandPicker } from "./pages/BrandPicker";
import { BrandLayout } from "./pages/BrandLayout";
import { BrandPage } from "./pages/BrandPage";
import { AssetPage } from "./pages/AssetPage";
import { ScopePage } from "./pages/ScopePage";
import { ScopeAssetPage } from "./pages/ScopeAssetPage";
import { Unavailable } from "./pages/Unavailable";
import { StandardsPage } from "./pages/StandardsPage";
import { NotFound } from "./pages/NotFound";
import { TextProvider, useText } from "./text";

// Routes. A file can be browsed three ways: under its brand, under its vertical, or under a vendor it carries.
//   /                                  the home page: verticals, their brands and the vendors
//   /ui                                every UI element and theme, for review; only with SHOW_UI_LINK=true
//   /brand/standards                   the earlier address of that page: goes on to /ui
//   /brand/:brand                      one business unit (filters in the URL: ?q=&vendor=&type=&tag=&status=&page=)
//   /brand/:brand/assets/:slug         the viewer (?page=12); link files list their links
//   /vertical/:vertical                a whole vertical (Appliance, Plumbing): every brand and vendor in it
//   /category/...                      the earlier address of the same pages: goes on to /vertical/...
//   /vendor/:vendor                    everything that carries one vendor (GE Plumbing, Whirlpool)
//   /brand/:brand/unavailable          shown for deleted / archived links
/** Links shared before the pages moved keep working, with their filters and open file. */
function OldVerticalLink() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={{ pathname: pathname.replace(/^\/category/, "/vertical"), search, hash }} replace />;
}

/** The review page exists only where the cms has SHOW_UI_LINK=true; anywhere else its address is not found. */
function DemoOnlyStandards() {
  return useText().uiLink ? <StandardsPage /> : <NotFound />;
}
function OldStandardsLink() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/ui", search, hash }} replace />;
}

const router = createBrowserRouter([
  { path: "/", element: <BrandPicker /> },
  { path: "/ui", element: <DemoOnlyStandards /> },
  { path: "/brand/standards", element: <OldStandardsLink /> },
  {
    path: "/brand/:brand",
    element: <BrandLayout />,
    children: [
      { index: true, element: <BrandPage /> },
      { path: "assets/:slug", element: <AssetPage /> },
      { path: "unavailable", element: <Unavailable /> },
    ],
  },
  { path: "/vertical/:vertical", element: <ScopePage kind="category" /> },
  { path: "/vertical/:vertical/assets/:slug", element: <ScopeAssetPage /> },
  { path: "/category/*", element: <OldVerticalLink /> },
  { path: "/vendor/:vendor", element: <ScopePage kind="vendor" /> },
  { path: "/vendor/:vendor/assets/:slug", element: <ScopeAssetPage /> },
  { path: "*", element: <NotFound /> },
]);

export function App() {
  return <TextProvider><RouterProvider router={router} /></TextProvider>;
}
