
const SUPABASE_FUNCTION =
  "https://atbuqizrkqkfbspmcexk.supabase.co/functions/v1/tmdb-proxy";

const SUPABASE_KEY = "sb_publishable_oi7z6CvA5kI_qeaud7-VQ_jDEGdRBn";

const movieGrid = document.getElementById("movieGrid");
const upcomingGrid = document.getElementById("upcomingGrid");
const searchInput = document.getElementById("movieSearch");
const searchBtn = document.getElementById("searchBtn");
const modal = document.getElementById("movieModal");
const modalBody = document.getElementById("modalBody");
const modalClose = document.getElementById("modalClose");

let currentMovies = [];
let currentCategory = "all";

const genreIds = {
  action: 28,
  drama: 18,
  comedy: 35,
  animation: 16
};

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function fetchTMDB(endpoint, params = {}) {
  const url = new URL(SUPABASE_FUNCTION);
  url.searchParams.set("endpoint", endpoint.replace(/^\/+/, ""));

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  });

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.status_message ||
      data.error ||
      data.details ||
      "Movie data could not be loaded."
    );
  }

  return data;
}

function formatMovie(movie) {
  const releaseDate = movie.release_date || "";

  return {
    id: movie.id,
    title: movie.title || "Untitled",
    year: releaseDate ? releaseDate.slice(0, 4) : "N/A",
    category: "movie",
    genres: movie.genre_ids || [],
    rating: movie.vote_average
      ? movie.vote_average.toFixed(1)
      : "N/A",
    duration: movie.runtime
      ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
      : "Not available",
    poster: movie.poster_path
      ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
      : "",
    description: movie.overview || "No description available."
  };
}

function showMessage(grid, message) {
  grid.innerHTML = `<p>${escapeHTML(message)}</p>`;
}

function renderMovies(list) {
  movieGrid.innerHTML = "";

  if (!list.length) {
    showMessage(movieGrid, "No movies found. Try another search.");
    return;
  }

  list.forEach(movie => {
    const card = document.createElement("div");
    card.className = "movie-card";

    card.innerHTML = `
      <img class="movie-poster"
        src="${escapeHTML(movie.poster)}"
        alt="${escapeHTML(movie.title)}"
        loading="lazy">

      <div class="movie-info">
        <h3>${escapeHTML(movie.title)}</h3>
        <p>${escapeHTML(movie.year)} · ${escapeHTML(movie.duration)}</p>
        <span class="rating">⭐ ${escapeHTML(movie.rating)}</span>
        <button class="details-btn">View Details</button>
      </div>
    `;

    card.querySelector(".details-btn").addEventListener("click", () => {
      showMovieDetails(movie);
    });

    movieGrid.appendChild(card);
  });
}

async function loadTrending() {
  showMessage(movieGrid, "Loading trending movies...");

  try {
    const data = await fetchTMDB("/trending/movie/day");
    currentMovies = (data.results || []).map(formatMovie);
    applyCategory();
  } catch (error) {
    showMessage(movieGrid, error.message);
  }
}

async function loadUpcoming() {
  showMessage(upcomingGrid, "Loading upcoming movies...");

  try {
    const data = await fetchTMDB("/movie/upcoming");
    const movies = (data.results || []).map(formatMovie);

    upcomingGrid.innerHTML = "";

    if (!movies.length) {
      showMessage(upcomingGrid, "No upcoming movies found.");
      return;
    }

    movies.forEach(movie => {
      const card = document.createElement("div");
      card.className = "movie-card";

      card.innerHTML = `
        <img class="movie-poster"
          src="${escapeHTML(movie.poster)}"
          alt="${escapeHTML(movie.title)}"
          loading="lazy">

        <div class="movie-info">
          <h3>${escapeHTML(movie.title)}</h3>
          <p>${escapeHTML(movie.year)}</p>
          <span class="rating">⭐ ${escapeHTML(movie.rating)}</span>
          <button class="details-btn">View Details</button>
        </div>
      `;

      card.querySelector(".details-btn").addEventListener("click", () => {
        showMovieDetails(movie);
      });

      upcomingGrid.appendChild(card);
    });
  } catch (error) {
    showMessage(upcomingGrid, error.message);
  }
}

function applyCategory() {
  if (currentCategory === "all") {
    renderMovies(currentMovies);
    return;
  }

  const genreId = genreIds[currentCategory];

  const filtered = currentMovies.filter(movie =>
    movie.genres.includes(genreId)
  );

  renderMovies(filtered);
}

async function searchMovies() {
  const query = searchInput.value.trim();

  if (!query) {
    currentCategory = "all";
    await loadTrending();
    return;
  }

  showMessage(movieGrid, "Searching movies...");

  try {
    const data = await fetchTMDB("/search/movie", {
      query,
      include_adult: "false"
    });

    currentMovies = (data.results || []).map(formatMovie);
    currentCategory = "all";
    renderMovies(currentMovies);
  } catch (error) {
    showMessage(movieGrid, error.message);
  }
}

// Hindi and English Trailer Player
function renderTrailerSection(videoData) {
  const videos = (videoData.results || []).filter(video =>
    video.site === "YouTube" &&
    (video.type === "Trailer" || video.type === "Teaser") &&
    video.key
  );

  function chooseTrailer(language) {
    const matches = videos.filter(video =>
      video.iso_639_1 === language
    );

    return matches.sort((a, b) => {
      if (a.official !== b.official) {
        return Number(b.official) - Number(a.official);
      }

      if (a.type !== b.type) {
        return a.type === "Trailer" ? -1 : 1;
      }

      return new Date(b.published_at || 0) -
        new Date(a.published_at || 0);
    })[0];
  }

  const hindiTrailer = chooseTrailer("hi");
  const englishTrailer = chooseTrailer("en");

  const initialTrailer = hindiTrailer || englishTrailer;

  return `
    <section class="trailer-section" style="margin:22px 0;">
      <h3>Watch Movie Trailer</h3>

      <div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0;">

        <button type="button"
          class="trailer-language-btn"
          data-language="hi"
          data-video-key="${hindiTrailer ? escapeHTML(hindiTrailer.key) : ""}"
          style="padding:10px 16px;cursor:pointer;border:0;border-radius:7px;">
          Hindi Trailer
        </button>

        <button type="button"
          class="trailer-language-btn"
          data-language="en"
          data-video-key="${englishTrailer ? escapeHTML(englishTrailer.key) : ""}"
          style="padding:10px 16px;cursor:pointer;border:0;border-radius:7px;">
          English Trailer
        </button>

      </div>

      <div style="position:relative;width:100%;aspect-ratio:16/9;">
        <iframe
          id="movieTrailerFrame"
          src="${initialTrailer
            ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(initialTrailer.key)}`
            : "about:blank"}"
          title="Movie Trailer"
          style="width:100%;height:100%;border:0;border-radius:10px;"
          allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share"
          allowfullscreen>
        </iframe>
      </div>

      <p id="trailerStatus" style="font-size:12px;">
        ${initialTrailer
          ? "Trailers are played from YouTube."
          : "Choose Hindi or English Trailer to search YouTube."}
      </p>
    </section>
  `;
}

// YouTube Search and Trailer Switching
function setupTrailerButtons(movieTitle) {
  const buttons = modalBody.querySelectorAll(".trailer-language-btn");
  const frame = modalBody.querySelector("#movieTrailerFrame");
  const status = modalBody.querySelector("#trailerStatus");

  buttons.forEach(button => {
    button.addEventListener("click", async () => {
      const language = button.dataset.language;
      let videoKey = button.dataset.videoKey;

      if (!frame) return;

      buttons.forEach(item => {
        item.style.background = "";
        item.style.color = "";
      });

      button.style.background = "#2563eb";
      button.style.color = "#ffffff";

      button.disabled = true;

      try {
        if (!videoKey) {
          if (status) {
            status.textContent =
              `Searching ${language === "hi" ? "Hindi" : "English"} trailer...`;
          }

          const data = await fetchTMDB("/youtube/search", {
            query: movieTitle,
            language: language
          });

          videoKey = data.results?.[0]?.key;

          if (!videoKey) {
            throw new Error(
              `${language === "hi" ? "Hindi" : "English"} trailer not found.`
            );
          }

          // Save found video ID for next click
          button.dataset.videoKey = videoKey;
        }

        frame.src =
          `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoKey)}`;

        if (status) {
          status.textContent = "Trailer loaded from YouTube.";
        }

      } catch (error) {
        if (status) {
          status.textContent =
            error.message || "Trailer search failed.";
        }

      } finally {
        button.disabled = false;
      }
    });
  });

  const initialButton = [...buttons].find(button =>
    button.dataset.videoKey &&
    frame &&
    frame.src.includes(
      encodeURIComponent(button.dataset.videoKey)
    )
  );

  if (initialButton) {
    initialButton.style.background = "#2563eb";
    initialButton.style.color = "#ffffff";
  }
}

// Clickable India Watch Providers
function renderWatchProviders(providerData) {
  const india = providerData?.results?.IN;

  if (!india) {
    return `
      <section class="watch-section" style="margin:22px 0;">
        <h3>Watch Options in India</h3>
        <p>No streaming availability is currently listed for India.</p>
      </section>
    `;
  }

  const categories = [
    { key: "flatrate", title: "Stream with Subscription" },
    { key: "free", title: "Free Streaming" },
    { key: "ads", title: "Free with Ads" },
    { key: "rent", title: "Rent" },
    { key: "buy", title: "Buy" }
  ];

  const watchLink = india.link || "";
  let sections = "";

  categories.forEach(category => {
    const providers = india[category.key] || [];

    if (!providers.length) return;

    sections += `
      <div class="provider-category" style="margin:15px 0;">
        <h4>${category.title}</h4>

        <div style="display:flex;flex-wrap:wrap;gap:12px;">
          ${providers.map(provider => {
            const logo = provider.logo_path
              ? `https://image.tmdb.org/t/p/w92${provider.logo_path}`
              : "";

            return `
              <a href="${escapeHTML(watchLink)}"
                target="_blank"
                rel="noopener noreferrer"
                title="View ${escapeHTML(provider.provider_name)} options"
                style="display:flex;align-items:center;gap:8px;padding:8px;text-decoration:none;border:1px solid #8885;border-radius:9px;color:inherit;">

                ${logo ? `
                  <img
                    src="${escapeHTML(logo)}"
                    alt=""
                    style="width:38px;height:38px;object-fit:contain;border-radius:7px;">
                ` : ""}

                <span>${escapeHTML(provider.provider_name)}</span>
              </a>
            `;
          }).join("")}
        </div>
      </div>
    `;
  });

  if (!sections) {
    sections = "<p>No providers listed for India.</p>";
  }

  return `
    <section class="watch-section" style="margin:22px 0;">
      <h3>Watch Options in India</h3>

      ${sections}

      ${watchLink ? `
        <a href="${escapeHTML(watchLink)}"
          target="_blank"
          rel="noopener noreferrer"
          style="display:inline-block;padding:12px 18px;background:#2563eb;color:white;text-decoration:none;border-radius:8px;margin-top:10px;">
          Watch Now / View All Options
        </a>
      ` : ""}

      <p style="font-size:12px;">
        Availability and playback are controlled by the streaming platform.
      </p>

      <p style="font-size:12px;">
        Streaming availability data: JustWatch via TMDB.
      </p>
    </section>
  `;
}

// Movie Details
async function showMovieDetails(movie) {
  modalBody.innerHTML = "<p>Loading movie details...</p>";
  modal.classList.add("active");
  modal.style.display = "flex";

  try {
    const [details, videoData, providerData] = await Promise.all([
      fetchTMDB(`/movie/${movie.id}`),
      fetchTMDB(`/movie/${movie.id}/videos`),
      fetchTMDB(`/movie/${movie.id}/watch/providers`).catch(error => {
        console.error("Watch Providers Error:", error);
        return { results: {} };
      })
    ]);

    const fullMovie = formatMovie(details);

    const trailerHTML = renderTrailerSection(videoData);
    const watchHTML = renderWatchProviders(providerData);

    modalBody.innerHTML = `
      <img
        src="${escapeHTML(fullMovie.poster)}"
        alt="${escapeHTML(fullMovie.title)}"
        style="width:150px;border-radius:10px;">

      <h2>${escapeHTML(fullMovie.title)}</h2>

      <p>Year: ${escapeHTML(fullMovie.year)}</p>
      <p>Rating: ⭐ ${escapeHTML(fullMovie.rating)}/10</p>
      <p>Duration: ${escapeHTML(fullMovie.duration)}</p>

      <p>Genres: ${escapeHTML(
        (details.genres || []).map(g => g.name).join(", ") ||
        "Not available"
      )}</p>

      <h3>Overview</h3>
      <p>${escapeHTML(fullMovie.description)}</p>

      ${trailerHTML}
      ${watchHTML}
    `;

    setupTrailerButtons(fullMovie.title);

  } catch (error) {
    modalBody.innerHTML = `<p>${escapeHTML(error.message)}</p>`;
  }
}

function closeModal() {
  modal.classList.remove("active");
  modal.style.display = "none";
}

modalClose.addEventListener("click", closeModal);

modal.addEventListener("click", event => {
  if (event.target === modal) closeModal();
});

searchBtn.addEventListener("click", searchMovies);

searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") searchMovies();
});

document.querySelectorAll("[data-category]").forEach(button => {
  button.addEventListener("click", () => {
    currentCategory = button.dataset.category;
    applyCategory();
  });
});

// Start CineFind
loadTrending();
loadUpcoming();
