import { createClient } from "@supabase/supabase-js";

export default async (req: Request) => {
  try {
    const { searchParams } = new URL(req.url);
    const path = searchParams.get("path");
    if (!path) return new Response("Missing path", { status: 400 });

    const supabase = createClient(
      process.env.SUPABASE_DATABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data, error } = await supabase
      .storage
      .from(process.env.SUPABASE_STORAGE_BUCKET!)
      .createSignedUrl(path, 3600);

    if (error) return new Response(error.message, { status: 500 });

    return Response.json({ url: data.signedUrl });
  } catch (err: any) {
    return new Response(err.message, { status: 500 });
  }
};

export const config = { path: "/api/audio-url" };
