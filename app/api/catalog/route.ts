const PUBLIC_DOMAIN_MARKS = [
  "http://creativecommons.org/publicdomain/mark/1.0/",
  "https://creativecommons.org/publicdomain/mark/1.0/",
];

type ArchiveDoc = {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  description?: string | string[];
  year?: number | string;
  downloads?: number;
  licenseurl?: string | string[];
  subject?: string | string[];
};

const fallbackItems = [
  {
    id: "LittleNemo1905-1914ByWinsorMccay",
    title: "Little Nemo 1905–1914",
    creator: "Winsor McCay",
    description:
      "Petualangan mimpi klasik dengan ilustrasi arsitektural yang masih terasa ajaib sampai sekarang.",
    year: "1905",
    downloads: 0,
    tags: ["Classic", "Fantasy", "Public Domain"],
  },
  {
    id: "BringingUpFatherSeries1",
    title: "Bringing Up Father",
    creator: "George McManus",
    description:
      "Komedi strip era awal dengan ekspresi kuat, ritme cepat, dan desain panel klasik.",
    year: "1919",
    downloads: 0,
    tags: ["Comedy", "Classic", "Public Domain"],
  },
  {
    id: "tales-from-the-crypt-17",
    title: "Tales From The Crypt #17",
    creator: "EC Comics",
    description:
      "Antologi horor Golden Age dengan atmosfer pulp dan ilustrasi tinta yang tajam.",
    year: "1950",
    downloads: 0,
    tags: ["Horror", "Pulp", "Public Domain"],
  },
  {
    id: "superdetectivelibrary065fbogof39",
    title: "Super Detective Library #65",
    creator: "Public-domain archive",
    description:
      "Misteri detektif Inggris dalam format komik saku klasik tahun 1950-an.",
    year: "1955",
    downloads: 0,
    tags: ["Mystery", "Detective", "Public Domain"],
  },
  {
    id: "StoriesByFamousAuthorsIllustrated011",
    title: "Stories by Famous Authors #11",
    creator: "Golden Age archive",
    description:
      "Adaptasi komik klasik dari kisah Ben-Hur karya Lew Wallace.",
    year: "1950",
    downloads: 0,
    tags: ["Adventure", "History", "Public Domain"],
  },
];

function first(value: string | string[] | undefined, fallback = "") {
  if (Array.isArray(value)) return value[0] ?? fallback;
  return value ?? fallback;
}

function tags(value: string | string[] | undefined) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values.slice(0, 3).map((tag) => String(tag));
}

function shapeItem(doc: ArchiveDoc) {
  const id = String(doc.identifier);
  return {
    id,
    title: first(doc.title, "Untitled comic"),
    creator: first(doc.creator, "Unknown creator"),
    description: first(
      doc.description,
      "Komik klasik dari koleksi public domain Internet Archive.",
    ).replace(/<[^>]+>/g, ""),
    year: doc.year ? String(doc.year) : "Classic",
    downloads: Number(doc.downloads ?? 0),
    tags: tags(doc.subject).length
      ? tags(doc.subject)
      : ["Comics", "Public Domain"],
    cover: `https://archive.org/services/img/${encodeURIComponent(id)}`,
    sourceUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
    license: "Public Domain Mark 1.0",
    provider: "archive" as const,
  };
}

function fallback(query: string) {
  const needle = query.toLocaleLowerCase();
  return fallbackItems
    .filter((item) => {
      if (!needle) return true;
      return [item.title, item.creator, item.description, ...item.tags]
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle);
    })
    .map((item) =>
      shapeItem({
        identifier: item.id,
        title: item.title,
        creator: item.creator,
        description: item.description,
        year: item.year,
        downloads: item.downloads,
        subject: item.tags,
        licenseurl: PUBLIC_DOMAIN_MARKS[0],
      }),
    );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const safeTerms = rawQuery
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);

  const licenseClause = `(${PUBLIC_DOMAIN_MARKS.map(
    (mark) => `licenseurl:\"${mark}\"`,
  ).join(" OR ")})`;
  const searchClause = safeTerms.length
    ? safeTerms
        .map(
          (term) =>
            `(title:${term}* OR creator:${term}* OR subject:${term}*)`,
        )
        .join(" AND ")
    : "";
  const query = [
    "mediatype:texts",
    "collection:comics",
    licenseClause,
    searchClause,
  ]
    .filter(Boolean)
    .join(" AND ");

  const params = new URLSearchParams({
    q: query,
    rows: "18",
    page: "1",
    output: "json",
  });
  for (const field of [
    "identifier",
    "title",
    "creator",
    "description",
    "year",
    "downloads",
    "licenseurl",
    "subject",
  ]) {
    params.append("fl[]", field);
  }
  params.append("sort[]", "downloads desc");

  try {
    const response = await fetch(
      `https://archive.org/advancedsearch.php?${params.toString()}`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "DiTz-Komik/1.0 (public-domain comic reader)",
        },
        signal: AbortSignal.timeout(8_000),
      },
    );

    if (!response.ok) throw new Error(`Archive returned ${response.status}`);

    const payload = (await response.json()) as {
      response?: { docs?: ArchiveDoc[]; numFound?: number };
    };
    const liveItems = (payload.response?.docs ?? [])
      .filter((doc) => doc.identifier)
      .map(shapeItem);

    return Response.json({
      items: liveItems.length ? liveItems : fallback(rawQuery),
      total: payload.response?.numFound ?? liveItems.length,
      source: liveItems.length ? "live" : "curated-fallback",
      provider: "Internet Archive",
      licenseFilter: "Public Domain Mark 1.0",
    });
  } catch {
    const items = fallback(rawQuery);
    return Response.json({
      items,
      total: items.length,
      source: "curated-fallback",
      provider: "Internet Archive",
      licenseFilter: "Public Domain Mark 1.0",
    });
  }
    }
                    
