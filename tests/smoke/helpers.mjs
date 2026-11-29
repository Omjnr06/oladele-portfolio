export const asTerminal = (page) =>
  page.addInitScript(() => {
    try {
      if (!localStorage.getItem("omj-prefs")) localStorage.setItem("omj-prefs", JSON.stringify({ pack: "modern", variant: "cyan" }));
    } catch {}
  });

export const noSpotify = (page) => page.route("**/api/spotify/top", (r) => r.fulfill({ json: { tracks: null } }));
