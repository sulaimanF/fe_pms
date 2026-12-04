"use client";

import { Fragment, useEffect, useSyncExternalStore } from "react";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { queryClient } from "@/lib/queryClient";
import {
  captureSession,
  getSessionSnapshot,
  initializeSession,
  isCurrentSession,
  readStoredToken,
  subscribeSessionEvents,
  getServerSessionSnapshot,
  subscribeSession,
  acknowledgeLogout,
} from "@/lib/session";
import { endSession } from "@/lib/sessionLifecycle";
import { verifySession } from "@/lib/sessionVerification";
import { prepareSession } from "./slices/authSlice";
import { store, persistor } from "./store";
import LoadingOverlay from "@/components/ui/LoadingOverlay";

function SessionBoundary({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot,
  );

  useEffect(() => {
    let active = true;
    let version = 0;
    const unsubscribe = subscribeSessionEvents((event) => {
      if (event.type === "unauthorized") {
        if (isCurrentSession(event.context)) {
          void endSession({ reason: "expired", context: event.context });
        }
      } else if (event.id === getSessionSnapshot().id) {
        if (event.type === "ended") {
          // Explicit logout waits for the server result; expiration/OTP rollback keep their flow.
          if (event.reason === "logout" || getSessionSnapshot().logout) return;
          router.replace("/login");
          if (!event.storageCleared)
            toast.warning(
              "Sesi lokal berakhir, tetapi penyimpanan sesi gagal dibersihkan.",
            );
          else if (event.reason === "expired")
            toast.warning("Sesi telah berakhir. Silakan login kembali.");
          else if (event.reason === "login-rollback")
            toast.warning(
              "Percobaan login dibatalkan. Silakan login kembali untuk mendapatkan OTP baru.",
            );
        } else if (
          event.status === "unconfirmed" &&
          event.reason !== "logout"
        ) {
          toast.warning(
            event.reason === "login-rollback"
              ? "Percobaan login sudah dibatalkan secara lokal. Pencabutan token di server belum dapat dipastikan."
              : "Anda sudah logout lokal. Pencabutan token di server belum dapat dipastikan.",
          );
        }
      }
    });

    const synchronize = async (external = false) => {
      // Another tab clearing the same token must not dismiss our explicit logout progress.
      if (external && getSessionSnapshot().logout && readStoredToken() === null)
        return;
      const ownVersion = ++version;
      const previous = captureSession();
      if (external && getSessionSnapshot().ready) {
        await endSession({ reason: "external", context: previous });
      }
      if (!active || ownVersion !== version) return;
      const context =
        !getSessionSnapshot().ready || external
          ? initializeSession(readStoredToken())
          : captureSession();
      const auth = store.getState().auth;
      if (
        getSessionSnapshot().status === "valid" &&
        auth.isAuthenticated &&
        auth.token === context.token &&
        context.token
      )
        return;
      if (!context.token) {
        if (auth.reference && !auth.isAuthenticated && !auth.token) {
          store.dispatch(prepareSession());
          return;
        }
        if (
          auth.isAuthenticated ||
          auth.token ||
          auth.user ||
          (Array.isArray(auth.roles) && auth.roles.length > 0) ||
          (Array.isArray(auth.permissions) && auth.permissions.length > 0) ||
          (Array.isArray(auth.menu) && auth.menu.length > 0)
        ) {
          await endSession({ reason: "external", context });
        }
        return;
      }
      const incompleteLogin =
        !external && !(auth.isAuthenticated && auth.token === context.token);
      await verifySession(context, incompleteLogin);
    };
    // Revalidate restored auth; preserve a pending OTP and reuse an in-memory verified login.
    void synchronize();

    const onStorage = (event: StorageEvent) => {
      if (
        (event.key === "token" || event.key === null) &&
        readStoredToken() !== captureSession().token
      ) {
        void synchronize(true);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      version++;
      unsubscribe();
      window.removeEventListener("storage", onStorage);
    };
  }, [router]);

  useEffect(() => {
    const progress = session.logout;
    if (progress?.status !== "finished") return;
    if (pathname !== "/login") {
      router.replace("/login");
      return;
    }
    // Notify after the login subtree (including its toaster) has mounted.
    // Read the live snapshot so repeated effects cannot notify twice or affect a newer session.
    const current = getSessionSnapshot();
    if (current.id !== session.id || current.logout !== progress) return;
    acknowledgeLogout(session.id);
    if (progress.outcome.status === "confirmed")
      toast.success(progress.outcome.message || "Logged out successfully.");
    else if (progress.outcome.status === "unconfirmed")
      toast.warning(
        "Anda sudah logout lokal. Pencabutan token di server belum dapat dipastikan.",
      );
    else toast.info("Sesi lokal telah berakhir.");
    if (!progress.storageCleared)
      toast.warning(
        "Sesi lokal berakhir, tetapi pembersihan penyimpanan atau cache sesi belum seluruhnya berhasil.",
      );
  }, [session.id, session.logout, pathname, router]);

  // Discard private form/observer state on a boundary; keep an ongoing OTP mounted.
  const boundaryKey =
    pathname === "/login" || pathname === "/otp" || pathname === "/"
      ? "auth"
      : session.id;
  if (!session.ready) return null;
  return (
    <>
      {session.logout && (
        <div role="status" aria-live="polite" aria-busy="true">
          <LoadingOverlay open text="Logging out..." />
        </div>
      )}
      <Fragment key={boundaryKey}>{children}</Fragment>
    </>
  );
}

export default function ReduxProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <QueryClientProvider client={queryClient}>
          <SessionBoundary>{children}</SessionBoundary>
        </QueryClientProvider>
      </PersistGate>
    </Provider>
  );
}
