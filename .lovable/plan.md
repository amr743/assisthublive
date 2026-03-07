

## Plan: Replace System Logo with Uploaded 51Talk Image

### Changes

1. **Copy uploaded image** to `src/assets/51talk-logo-new.png`

2. **Update `src/pages/Auth.tsx`** — change the logo import from `51talk-logo.jpg` to the new `51talk-logo-new.png`

3. **Update `src/components/layout/AppSidebar.tsx`** — replace the sidebar logo with the new image (need to check current implementation)

4. **Update `index.html`** — set the new image as favicon by copying it to `public/favicon.png` and updating the `<link rel="icon">` tag

5. **Update OG/Twitter meta image tags** in `index.html` to reference the new logo

### Files to Modify
- `src/assets/` (copy new image)
- `public/` (copy for favicon)
- `src/pages/Auth.tsx`
- `src/components/layout/AppSidebar.tsx`
- `index.html`

