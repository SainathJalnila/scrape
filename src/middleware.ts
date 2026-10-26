import { NextRequest, NextResponse } from "next/server";
import { decrypt, AUTH_COOKIE_NAME } from "@/lib/auth-utils";

// 1. Define public routes that must be accessible without authentication
const publicRoutes = ["/login", "/signup", "/api/auth/login", "/api/auth/signup"];

// 2. Define protected dashboard page route prefixes
const protectedPagePrefixes = [
    "/dashboard",
    "/business",
    "/businesses",
    "/extractors",
    "/data-center",
    "/lead-targeting",
    "/tech-scanner",
    "/seo-report",
    "/pipeline",
    "/messages",
    "/autosender",
    "/daily-pipeline",
    "/follow-ups",
    "/timeline",
    "/settings",
    "/help",
    "/admin",
    "/opportunities",
];

export default async function middleware(req: NextRequest) {
    const path = req.nextUrl.pathname;
    const normalizedPath = path.toLowerCase();

    // Check if path is a public route
    const isPublicRoute = publicRoutes.some(
        (route) => normalizedPath === route || normalizedPath.startsWith(`${route}/`)
    );

    // Check if path is a protected dashboard page (including nested routes)
    const isProtectedPage =
        normalizedPath === "/" ||
        protectedPagePrefixes.some(
            (prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
        );

    // Check if path is a protected API route
    const isProtectedApi =
        path.startsWith("/api/scrape") ||
        path.startsWith("/api/business") ||
        path.startsWith("/api/v1/opportunities");

    const isProtectedRoute = isProtectedPage || isProtectedApi;

    // Check for session cookie or authorization header
    let token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
    if (!token) {
        const authHeader = req.headers.get("authorization");
        if (authHeader?.startsWith("Bearer ")) {
            token = authHeader.substring(7);
        }
    }

    let session = null;
    if (token) {
        try {
            session = await decrypt(token);
        } catch {
            // Token invalid or expired
        }
    }

    // Return 401 for API routes or redirect to /login for pages if user is not authenticated
    if (isProtectedRoute && !session) {
        if (path.startsWith("/api/")) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        console.log("Middleware: No session, redirecting to /login", { path });
        const redirectRes = NextResponse.redirect(new URL("/login", req.nextUrl));
        if (token) {
            redirectRes.cookies.delete(AUTH_COOKIE_NAME);
        }
        return redirectRes;
    }

    // Redirect to dashboard root if user is authenticated and trying to access login/signup
    if (isPublicRoute && session && !req.nextUrl.pathname.startsWith("/api/auth")) {
        console.log("Middleware: Session exists, redirecting to /", { path });
        return NextResponse.redirect(new URL("/", req.nextUrl));
    }

    // Friendly alias redirects for authenticated users
    if (session) {
        if (normalizedPath === "/dashboard" || normalizedPath.startsWith("/dashboard/")) {
            return NextResponse.redirect(new URL("/", req.nextUrl));
        }
        if (normalizedPath === "/businesses" || normalizedPath.startsWith("/businesses/")) {
            return NextResponse.redirect(new URL("/business", req.nextUrl));
        }
    }

    return NextResponse.next();
}

// Routes Middleware should not run on
export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
