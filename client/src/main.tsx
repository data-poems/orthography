import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

import { followTheme, resolveTheme } from "./lib/theme";

const params = new URLSearchParams(location.search);
document.documentElement.dataset.theme = resolveTheme(params);
if (params.get("bare") === "1") document.documentElement.dataset.bare = "true";
else followTheme();

createRoot(document.getElementById("root")!).render(<App />);
