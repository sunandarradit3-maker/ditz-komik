const API = "https://api.mangadex.org";

function titleOf(attributes: Record<string, unknown>) {
  const title = attributes.title as Record<string, string> | undefined;
  return title?.en ?? Object.values(title ?? {})[0] ?? "Untitled manga";
}

function descriptionOf(attributes: Record<string, unknown>) {
  const description = attributes.description as
    | Record<string, string>
    | undefined;
  return description?.en ?? Object.values(description ?? {})[0] ?? "";
}

async function mangadexFetch(path: string) {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": "DiTz-Komik/1.0 (non-commercial MangaDex demo)",
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`MangaDex returned ${response.status}`);
  return response.json();
}

async function searchManga(query: string) {
  const params = new URLSearchParams({ limit: "18" });
  if (query) params.set("title", query.slice(0, 80));
  params.append("includes[]", "cover_art");
  params.append("availableTranslatedLanguage[]", "en");
  params.append("contentRating[]", "safe");
  params.append("contentRating[]", "suggestive");
  params.append("order[followedCount]", "desc");

  const payload = (await mangadexFetch(`/manga?${params.toString()}`)) as {
    data?: Array<{
      id: string;
      attributes: Record<string, unknown>;
      relationships?: Array<{
        type: string;
        attributes?: { fileName?: string };
      }>;
    }>;
  };

  return (payload.data ?? []).map((manga) => {
    const attributes = manga.attributes;
    const cover = manga.relationships?.find(
      (relationship) => relationship.type === "cover_art",
    )?.attributes?.fileName;
    const rawTags = (attributes.tags as
      | Array<{ attributes?: { name?: Record<string, string> } }>
      | undefined) ?? [];
    const tags = rawTags
      .map((tag) => tag.attributes?.name?.en)
      .filter((tag): tag is string => Boolean(tag))
      .slice(0, 3);

    return {
      id: manga.id,
      title: titleOf(attributes),
      creator: "MangaDex community",
      description:
        descriptionOf(attributes) ||
        "Manga komunitas dengan chapter terjemahan yang tersedia di MangaDex.",
      year: attributes.year ? String(attributes.year) : "Ongoing",
      status: attributes.status ?? "unknown",
      tags,
      cover: cover
        ? `https://uploads.mangadex.org/covers/${manga.id}/${cover}.256.jpg`
        : "",
      sourceUrl: `https://mangadex.org/title/${manga.id}`,
      license: "MangaDex non-commercial API",
      provider: "mangadex" as const,
    };
  });
}

async function listChapters(mangaId: string) {
  const params = new URLSearchParams({ manga: mangaId, limit: "100" });
  params.append("translatedLanguage[]", "en");
  params.append("contentRating[]", "safe");
  params.append("contentRating[]", "suggestive");
  params.append("includes[]", "scanlation_group");
  params.append("order[chapter]", "asc");

  const payload = (await mangadexFetch(`/chapter?${params.toString()}`)) as {
    data?: Array<{
      id: string;
      attributes: {
        chapter?: string | null;
        title?: string | null;
        volume?: string | null;
        translatedLanguage?: string;
      };
      relationships?: Array<{
        type: string;
        attributes?: { name?: string };
      }>;
    }>;
  };

  return (payload.data ?? []).map((chapter, index) => ({
    id: chapter.id,
    number: chapter.attributes.chapter ?? String(index + 1),
    title: chapter.attributes.title ?? "Untitled chapter",
    volume: chapter.attributes.volume,
    language: chapter.attributes.translatedLanguage ?? "en",
    group:
      chapter.relationships?.find(
        (relationship) => relationship.type === "scanlation_group",
      )?.attributes?.name ?? "MangaDex contributor",
  }));
}

async function readChapter(chapterId: string) {
  const [atHome, chapterInfo] = (await Promise.all([
    mangadexFetch(`/at-home/server/${chapterId}`),
    mangadexFetch(`/chapter/${chapterId}?includes[]=scanlation_group`),
  ])) as [
    {
      baseUrl: string;
      chapter: { hash: string; dataSaver?: string[]; data?: string[] };
    },
    {
      data?: {
        attributes?: { chapter?: string | null; title?: string | null };
        relationships?: Array<{
          type: string;
          attributes?: { name?: string };
        }>;
      };
    },
  ];

  const files = atHome.chapter.dataSaver?.length
    ? atHome.chapter.dataSaver
    : (atHome.chapter.data ?? []);
  const mode = atHome.chapter.dataSaver?.length ? "data-saver" : "data";
  const pages = files.map(
    (file) =>
      `${atHome.baseUrl}/${mode}/${atHome.chapter.hash}/${encodeURIComponent(file)}`,
  );
  const group =
    chapterInfo.data?.relationships?.find(
      (relationship) => relationship.type === "scanlation_group",
    )?.attributes?.name ?? "MangaDex contributor";

  return {
    pages,
    chapter: chapterInfo.data?.attributes?.chapter ?? "?",
    title: chapterInfo.data?.attributes?.title ?? "Chapter",
    attribution: `MangaDex · ${group}`,
    sourceUrl: `https://mangadex.org/chapter/${chapterId}`,
    notice:
      "Provider ini hanya untuk demo nonkomersial. Kredit MangaDex dan grup penerjemah wajib ditampilkan.",
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") ?? "search";

  try {
    if (mode === "search") {
      const query = (url.searchParams.get("q") ?? "").trim();
      const items = await searchManga(query);
      return Response.json({
        items,
        provider: "MangaDex",
        usage: "non-commercial-only",
        attributionRequired: true,
      });
    }

    if (mode === "chapters") {
      const mangaId = url.searchParams.get("mangaId") ?? "";
      if (!/^[0-9a-f-]{36}$/i.test(mangaId)) {
        return Response.json({ error: "Manga ID tidak valid." }, { status: 400 });
      }
      return Response.json({
        chapters: await listChapters(mangaId),
        provider: "MangaDex",
        usage: "non-commercial-only",
      });
    }

    if (mode === "read") {
      const chapterId = url.searchParams.get("chapterId") ?? "";
      if (!/^[0-9a-f-]{36}$/i.test(chapterId)) {
        return Response.json(
          { error: "Chapter ID tidak valid." },
          { status: 400 },
        );
      }
      return Response.json(await readChapter(chapterId));
    }

    return Response.json({ error: "Mode tidak tersedia." }, { status: 400 });
  } catch {
    return Response.json(
      {
        error:
          "MangaDex sedang tidak dapat dijangkau atau dibatasi jaringan. Coba lagi nanti.",
        provider: "MangaDex",
      },
      { status: 502 },
    );
  }
      }
                            
