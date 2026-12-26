import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PwaStatus } from "./components/PwaStatus";
import { ToastProvider } from "./components/ToastProvider";
import { MergePage } from "./features/merge/MergePage";
import { ReorderPage } from "./features/reorder/ReorderPage";
import { SplitPage } from "./features/split/SplitPage";

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MergePage />} />
          <Route path="/split" element={<SplitPage />} />
          <Route path="/reorder" element={<ReorderPage />} />
          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
        <PwaStatus />
      </BrowserRouter>
    </ToastProvider>
  );
}
