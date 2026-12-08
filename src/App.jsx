import React from "react";
import { createPortal } from "react-dom";
import AppRoutes from "./routes/approutes";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

function App() {
  return (
    <>
      <AppRoutes />
      {createPortal(<ToastContainer newestOnTop />, document.body)}
    </>
  );
}

export default App;
