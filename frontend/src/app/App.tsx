import { RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { AnalysisProvider } from "./store/AnalysisStore";
import { EngineProvider } from "./store/EngineStore";
import { ThemeProvider } from "./theme/ThemeProvider";
import { router } from "./routes";

export default function App() {
  return (
    <ThemeProvider>
      <div className="dark size-full min-h-screen">
        <AnalysisProvider>
          <EngineProvider>
          <RouterProvider router={router} />
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              style: {
                background: "var(--ss-card)",
                border: "1px solid var(--border)",
                color: "var(--ss-offwhite)",
              },
            }}
          />
          </EngineProvider>
        </AnalysisProvider>
      </div>
    </ThemeProvider>
  );
}
