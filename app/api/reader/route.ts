type IIIFBody = {
  id?: string;
  "@id"?: string;
  type?: string;
  service?:
    | { id?: string; "@id"?: string }
    | Array<{ id?: string; "@id"?: string }>;
  items?: IIIFBody[];
};

type Canvas = {
  id?: string;
  label?: unknown;
  items?: Array<{ items?: Array<{ body?: IIIFBody }> }>;
  images?: Array<{ resource?: IIIFBody }>;
};

function imageFromBody(body?: IIIFBody): string | null {
  if (!body) return null;
  if (body.type === "Choice" && body.items?.length) {
    return imageFromBody(body.items[0]);
  }

  const services = Array.isArray(body.service)
    ? body.service
    : body.service
      ? [body.service]
      : [];
  const serviceId = services[0]?.id ?? services[0]?.["@id"];
  if (serviceId) {
    return `${serviceId.replace(/\/$/, "")}/full/1400,/0/default.jpg`;
  }

  return body.id ?? body["@id"] ?? null;
}

function extractPages(manifest: {
  items?: Canvas[];
  sequences?: Array<{ canvases?: Canvas[] }>;
}) {
  const canvases = manifest.items ?? manifest.sequences?.[0]?.canvases ?? [];
  return canvases
    .map((canvas) => {
      const v3Body = canvas.items?.[0]?.items?.[0]?.body;
      const v2Body = canvas.images?.[0]?.resource;
      return imageFromBody(v3Body ?? v2Body);
    })
    .filter((page): page is string => Boolean(page));
}

export async function GET(request: Request) {
  const identifier = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[a-zA-Z0-9._-]{3,160}$/.test(identifier)) {
    return Response.json({ error: "Identifier tidak valid." }, { status: 400 });
  }

  const manifestUrl = `https://iiif.archive.org/iiif/${encodeURIComponent(identifier)}/manifest.json`;
  try {
    const response = await fetch(manifestUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent": "DiTz-Komik/1.0 (IIIF public-domain reader)",
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw new Error(`IIIF returned ${response.status}`);

    const manifest = (await response.json()) as {
      items?: Canvas[];
      sequences?: Array<{ canvases?: Canvas[] }>;
      label?: unknown;
    };
    const pages = extractPages(manifest);
    if (!pages.length) {
      return Response.json(
        { error: "Halaman komik belum tersedia lewat IIIF." },
        { status: 404 },
      );
    }

    return Response.json({
      id: identifier,
      pages,
      manifestUrl,
      sourceUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
      license: "Public Domain Mark 1.0",
      attribution: "Internet Archive · IIIF",
    });
  } catch {
    return Response.json(
      {
        error:
          "Reader public-domain sedang tidak dapat dijangkau. Coba lagi sebentar.",
        sourceUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
      },
      { status: 502 },
    );
  }
}
