import { authMiddleware } from "@clerk/nextjs";

export default authMiddleware({
  // explicitly marking sign-in and sign-up as public prevents the infinite redirect loop
  publicRoutes: [
    "/", 
    "/sign-in(.*)",
    "/sign-up(.*)",
    "/api/assess", "/api/autoAssess", "/api/feedbackStore", "/api/feedbackStoreHosted"
  ],
});

export const config = {
  matcher: ["/((?!.+\\.[\\w]+$|_next).*)", "/", "/(api|trpc)(.*)"],
};