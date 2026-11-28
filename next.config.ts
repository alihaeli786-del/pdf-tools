import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@matbee/libreoffice-converter"],
  async redirects() {
    return [
      {
        source: "/pdf-to-jpg",
        destination: "/pdf-format-to-jpg",
        permanent: true,
      },
      {
        source: "/pdf-to-word",
        destination: "/converting-pdf-to-word",
        permanent: true,
      },
      {
        source: "/image-to-text",
        destination: "/extract-text-from-image",
        permanent: true,
      },
      {
        source: "/image-translator",
        destination: "/translate-image",
        permanent: true,
      },
      {
        source: "/pdf-to-excel",
        destination: "/convert-pdf-to-excel",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
