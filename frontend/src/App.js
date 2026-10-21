import React, { useEffect, useState, lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { FloatButton } from "antd";
import Loading from "./components/Loading";
import Private from "./Helper/Private";
import { AppConfigProvider } from "./context/AppConfigContext";
import "./App.css";

const App1 = lazy(() => import("./components/App1"));
const Dashboard = lazy(() => import("./dashboard/Dashboard"));

function App() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AppConfigProvider>
      {loading ? (
        <Loading />
      ) : (
        <div className="bg-slate-50 min-h-screen">
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/*" element={<App1 />} />
              <Route path="/admin/*" element={<Private><Dashboard /></Private>} />
            </Routes>
          </Suspense>
          <FloatButton.BackTop type="primary" visibilityHeight={50} />
        </div>
      )}
    </AppConfigProvider>
  );
}

export default App;
