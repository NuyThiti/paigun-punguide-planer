import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  logging: {
    // Off on purpose. Next 16 echoes browser console.warn/error into the dev
    // terminal with a source code frame, and its highlighter (next-code-frame,
    // highlight.rs) slices lines by byte — a Thai message on the framed line
    // ("โหลดข้อมูลผู้ใช้ไม่สำเร็จ …") lands mid-character, panics, and takes the
    // whole dev server down. Browser logs still show in the browser console.
    // Revisit once a Next release fixes the char-boundary panic.
    browserToTerminal: false,
  },
};

export default nextConfig;
