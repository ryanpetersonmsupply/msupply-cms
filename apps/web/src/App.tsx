import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { BrandPicker } from "./pages/BrandPicker";
import { BrandLayout } from "./pages/BrandLayout";
import { BrandPage } from "./pages/BrandPage";
import { AssetPage } from "./pages/AssetPage";
import { ScopePage } from "./pages/ScopePage";
import { ScopeAssetPage } from "./pages/ScopeAssetPage";
import { Unavailable } from "./pages/Unavailable";
import { StandardsPage } from "./pages/StandardsPage";
import { NotFound } from "./pages/NotFound";
import { TextProvider } from "./text";

// Routes. A file can be browsed three ways: under its brand, under its vertical, or under a vendor it carries.
//   /                                  the home page: verticals, their brands and the vendors
//   /brand/standards                   every UI element and theme, for review (a fixed path, so no brand can use that slug)
//   /brand/:brand                      one business unit (filters in the URL: ?q=&vendor=&type=&tag=&status=&page=)
//   /brand/:brand/assets/:slug         the viewer (?page=12); link files list their links
//   /category/:category                a whole vertical (Appliance, Plumbing): every brand and vendor in it
//   /vendor/:vendor                    everything that carries one vendor (GE Plumbing, Whirlpool)
//   /brand/:brand/unavailable          shown for deleted / archived links
const router = createBrowserRouter([
  { path: "/", element: <BrandPicker /> },
  { path: "/brand/standards", element: <StandardsPage /> },
  {
    path: "/brand/:brand",
    element: <BrandLayout />,
    children: [
      { index: true, element: <BrandPage /> },
      { path: "assets/:slug", element: <AssetPage /> },
      { path: "unavailable", element: <Unavailable /> },
    ],
  },
  { path: "/category/:category", element: <ScopePage kind="category" /> },
  { path: "/category/:category/assets/:slug", element: <ScopeAssetPage /> },
  { path: "/vendor/:vendor", element: <ScopePage kind="vendor" /> },
  { path: "/vendor/:vendor/assets/:slug", element: <ScopeAssetPage /> },
  { path: "*", element: <NotFound /> },
]);

export function App() {
  return <TextProvider><RouterProvider router={router} /></TextProvider>;
}
