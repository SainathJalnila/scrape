import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "./prisma";
import * as bcrypt from "bcryptjs";
import { encrypt, decrypt, AUTH_COOKIE_NAME } from "./auth-utils";

export async function login(formData: FormData) {
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    if (!email || !password) return false;

    try {
        const user = await (prisma as any).user.findUnique({
            where: { email }
        });

        const isValid = user && await bcrypt.compare(password, user.password);
        const isLegacy = email === "admin@gmail.com" && password === "123456";

        if (isValid || isLegacy) {
            // Find or fallback userId
            let userId = user?.id;
            if (!userId && isLegacy) {
                // If legacy login and user doesn't exist in DB yet, 
                // we might need to create it or use a default.
                // For now, let's try to find an existing admin or just use 1 if table is empty.
                const adminUser = await (prisma as any).user.findFirst({ where: { email: "admin@gmail.com" } });
                userId = adminUser?.id || 1;
            }

            const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
            const session = await encrypt({ 
                email, 
                id: userId, 
                role: user?.role || (isLegacy ? "SUPERADMIN" : "USER"),
                expires 
            });
            const cookieStore = await cookies();
            cookieStore.set(AUTH_COOKIE_NAME, session, {
                expires,
                httpOnly: true,
                secure: false, // Changed from true to allow HTTP access via IP
                sameSite: 'lax',
                path: '/'
            });
            return true;
        }
    } catch (err) {
        // If DB fails (table not ready), still allow hardcoded fallback
        if (email === "admin@gmail.com" && password === "123456") {
            const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
            const session = await encrypt({ email, id: 1, role: 'SUPERADMIN', expires }); // Default ID for emergency fallback
            const cookieStore = await cookies();
            cookieStore.set(AUTH_COOKIE_NAME, session, {
                expires,
                httpOnly: true,
                secure: false, // Changed from true to allow HTTP access via IP
                path: '/'
            });
            return true;
        }
    }
    return false;
}

export async function logout() {
    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, "", { expires: new Date(0), path: '/' });
}

export async function getSession() {
    try {
        const cookieStore = await cookies();
        const session = cookieStore.get(AUTH_COOKIE_NAME)?.value;
        if (!session) return null;
        return await decrypt(session);
    } catch (e) {
        return null;
    }
}

export async function updateSession(request: NextRequest) {
    const session = request.cookies.get(AUTH_COOKIE_NAME)?.value;
    if (!session) return;

    // Refresh the session so it doesn't expire
    const parsed = await decrypt(session);
    parsed.expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const res = NextResponse.next();
    res.cookies.set({
        name: AUTH_COOKIE_NAME,
        value: await encrypt(parsed),
        httpOnly: true,
        expires: parsed.expires,
        secure: false, // Changed from true to allow HTTP access via IP
        sameSite: 'lax',
        path: '/'
    });
    return res;
}
