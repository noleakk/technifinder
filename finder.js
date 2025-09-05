const $ = (selector) => document.querySelector(selector);

function normalize(str) {
  return (str || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(feat|ft|featuring)\b.*$/g, "")
    .replace(/[()[\]{}\-_'".,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function titleEquals(a, b) {
  return normalize(a) === normalize(b);
}
function artistEquals(a, b) {
  return normalize(a) === normalize(b);
}
async function searchItunes(params) {
  const url = new URL("https://itunes.apple.com/search");
  for (const [key, val] of Object.entries(params)) {
    url.searchParams.set(key, val);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error("Błąd sieci");
  return res.json();
}
function sortResults(arr) {
  return arr.sort((a, b) => {
    const aLen = (a.collectionName || "").length;
    const bLen = (b.collectionName || "").length;
    if (aLen !== bLen) return aLen - bLen;
    return (a.trackId || 0) - (b.trackId || 0);
  });
}
function renderResults(list, queryTitle, scopeNote) {
  $("#results").innerHTML = "";
  if (!list.length) {
    $("#status").textContent = `Brak dokładnych wyników dla "${queryTitle}"`;
    $("#note").textContent = scopeNote || "";
    return;
  }
  $("#status").textContent =
    `Znaleziono ${list.length} ${list.length === 1 ? "wynik" : "wyniki"} dla "${queryTitle}"`;
  $("#note").textContent = scopeNote || "";
  const frag = document.createDocumentFragment();
  for (const item of list.slice(0, 120)) {
    const card = document.createElement("div");
    card.className = "card";
    const img = document.createElement("img");
    img.alt = "Okładka albumu";
    img.loading = "lazy";
    img.src = (item.artworkUrl100 || "").replace("100x100bb", "300x300bb");
    const titleEl = document.createElement("div");
    titleEl.className = "t";
    titleEl.textContent = item.trackName || "(bez tytułu)";
    const artistEl = document.createElement("div");
    artistEl.className = "a";
    artistEl.textContent = item.artistName || "";
    card.append(img, titleEl, artistEl);
    frag.append(card);
  }
  $("#results").append(frag);
}
async function runSearch(title, artist) {
  $("#status").textContent = "Wyszukiwanie...";
  $("#note").textContent = "";
  $("#results").innerHTML = "";
  const songQ = title.trim();
  const artistQ = artist.trim();
  if (artistQ) {
    const data = await searchItunes({
      term: `${songQ} ${artistQ}`,
      media: "music",
      entity: "song",
      limit: "200"
    });
    const exactMatches = (data.results || []).filter(
      (x) => artistEquals(x.artistName, artistQ) && titleEquals(x.trackName, songQ)
    );
    if (!exactMatches.length) {
      $("#status").textContent = `Nie znaleziono "${songQ}" w wykonaniu ${artistQ}`;
      $("#note").textContent = "Spróbuj zmienić tytuł";
      $("#results").innerHTML = "";
      return;
    }
    const seen = new Set();
    const unique = [];
    for (const r of exactMatches) {
      if (seen.has(r.trackId)) continue;
      seen.add(r.trackId);
      unique.push(r);
    }
    renderResults(
      sortResults(unique),
      songQ,
      `Wyświetlane są tylko dokładne wyniki dla artysty: ${artistQ}`
    );
    return;
  }
  const data2 = await searchItunes({
    term: songQ,
    media: "music",
    entity: "song",
    limit: "200"
  });
  const byTitle = (data2.results || []).filter((x) => titleEquals(x.trackName, songQ));
  const seen2 = new Set();
  const unique2 = [];
  for (const r of byTitle) {
    if (seen2.has(r.trackId)) continue;
    seen2.add(r.trackId);
    unique2.push(r);
  }
  renderResults(
    sortResults(unique2),
    songQ,
    "Nie podano wykonawcy!!!! wyświetlane są wszystkie dokładne wyniki tytułu"
  );
}
$("#search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = $("#song").value;
  const artist = $("#artist").value;
  if (!title.trim()) {
    $("#status").textContent = "Wpisz tytuł utworu";
    return;
  }
  runSearch(title, artist).catch((err) => {
    console.error(err);
    $("#status").textContent = "Coś poszło nie tak xD";
  });
});