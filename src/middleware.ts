import { NextRequest, NextResponse } from "next/server";
import { decrypt, AUTH_COOKIE_NAME } from "@/lib/auth-utils";

// 1. Define which routes are protected
const protectedRoutes = ["/", "/api/scrape/start", "/api/scrape/status", "/api/businesses"];
const publicRoutes = ["/login", "/api/auth/login"];

export default async function middleware(req: NextRequest) {
    const path = req.nextUrl.pathname;
    const isProtectedRoute = protectedRoutes.includes(path) || path.startsWith("/api/scrape") || path.startsWith("/api/businesses");
    const isPublicRoute = publicRoutes.includes(path);

    // 2. Check for the session cookie
    const cookie = req.cookies.get(AUTH_COOKIE_NAME)?.value;

    let session = null;
    if (cookie) {
        try {
            session = await decrypt(cookie);
        } catch {
            // Token invalid or expired
        }
    }

    // 3. Redirect to /login if the user is not authenticated
    if (isProtectedRoute && !session) {
        console.log("Middleware: No session, redirecting to /login", { path });
        return NextResponse.redirect(new URL("/login", req.nextUrl));
    }

    // 4. Redirect to / if the user is authenticated and trying to access login
    if (isPublicRoute && session && !req.nextUrl.pathname.startsWith("/api/auth")) {
        console.log("Middleware: Session exists, redirecting to /", { path });
        return NextResponse.redirect(new URL("/", req.nextUrl));
    }

    console.log("Middleware: Proceeding to", { path, hasSession: !!session });
    return NextResponse.next();
}

// Routes Middleware should not run on
export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
