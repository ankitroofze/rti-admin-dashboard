import { useEffect, useRef } from "react";
import { toast } from "react-toastify";

const toastMap = {
  success: toast.success,
  warning: toast.warn,
  danger: toast.error,
  error: toast.error,
  info: toast.info,
};

const AppToast = ({ show, variant = "success", message, onClose }) => {
  const closeHandler = useRef(onClose);
  useEffect(() => {
    closeHandler.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!show || !message) return;
    let current = true;
    const notify = toastMap[variant] || toast.success;
    notify(message, {
      position: "top-right",
      autoClose: 2000,
      hideProgressBar: false,
      closeOnClick: true,
      pauseOnHover: true,
      draggable: true,
      onClose: () => {
        if (current) closeHandler.current?.();
      },
    });
    return () => { current = false; };
  }, [message, show, variant]);

  return null;
};

export default AppToast;
