
const SUPABASE_FUNCTION =
  "https://atbuqizrkqkfbspmcexk.supabase.co/functions/v1/tmdb-proxy";

// ==========================================
// HTML ELEMENTS
// ==========================================

const movieGrid = document.getElementById("movieGrid");
const upcomingGrid = document.getElementById("upcomingGrid");
const searchInput = document.getElementById("movieSearch");
const searchBtn = document.getElementById("searchBtn");

const app = document.querySelector(".app");
const moviePage = document.getElementById("moviePage");
const moviePageBody = document.getElementById("moviePageBody");
const backToMovies = document.getElementById("backToMovies");

let currentMovies = [];
let currentCategory = "all";
let previousScrollPosition = 0;
let currentDetailRequest = 0;

const genreIds = {
  action: 28,
  drama: 18,
  comedy: 35,
  animation: 16
};

// ==========================================
// REQUIRED ELEMENT CHECK
// ==========================================

if (
  !movieGrid ||
  !upcomingGrid ||
  !searchInput ||
  !searchBtn ||
  !app ||
  !moviePage ||
  !moviePageBody ||
  !backToMovies
) {
  throw new Error(
    "CineFind HTML elements are missing. Check index.html."
  );
}

// ==========================================
// ESCAPE HTML
// ==========================================

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// ==========================================
// TMDB API
// ==========================================

async function fetchTMDB(endpoint, params = {}) {
  const url = new URL(SUPABASE_FUNCTION);

  url.searchParams.set(
    "endpoint",
    endpoint.replace(/^\/+/, "")
  );

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  });

  const response = await fetch(url.toString());

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Invalid response from movie server.");
  }

  console.log("TMDB DATA:", endpoint, data);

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

// ==========================================
// FORMAT MOVIE
// ==========================================

function formatMovie(movie) {
  const releaseDate = movie.release_date || "";

  return {
    id: movie.id,
    title: movie.title || "Untitled",
    year: releaseDate
      ? releaseDate.slice(0, 4)
      : "N/A",

    category: "movie",

    genres: movie.genre_ids || [],

    rating:
      movie.vote_average !== undefined &&
      movie.vote_average !== null &&
      Number(movie.vote_count) > 0
        ? Number(movie.vote_average).toFixed(1)
        : "N/A",

    duration: movie.runtime
      ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
      : "Not available",

    poster: movie.poster_path
      ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
      : "",

    description:
      movie.overview || "No description available."
  };
}

// ==========================================
// SHOW MESSAGE
// ==========================================

function showMessage(grid, message) {
  grid.innerHTML = `<p>${escapeHTML(message)}</p>`;
}

// ==========================================
// OPEN MOVIE PAGE
// ==========================================

function openMoviePage(movie) {
  previousScrollPosition = window.scrollY;

  showMovieDetails(movie);

  window.scrollTo({
    top: 0,
    behavior: "instant"
  });
}

// ==========================================
// MOVIE CARD
// ==========================================

function createMovieCard(movie) {
  const card = document.createElement("div");

  card.className = "movie-card";

  card.innerHTML = `
    <img
      class="movie-poster"
      src="${escapeHTML(movie.poster)}"
      alt="${escapeHTML(movie.title)}"
      loading="lazy"
      tabindex="0"
      role="button"
      aria-label="View details for ${escapeHTML(movie.title)}">

    <div class="movie-info">

      <h3>${escapeHTML(movie.title)}</h3>

      <p>
        ${escapeHTML(movie.year)} ·
        ${escapeHTML(movie.duration)}
      </p>

      <span class="rating">
        ⭐ ${escapeHTML(movie.rating)}
      </span>

      <button class="details-btn" type="button">
        View Details
      </button>

    </div>
  `;

  const poster = card.querySelector(".movie-poster");
  const detailsButton = card.querySelector(".details-btn");

  poster.addEventListener("click", () => {
    openMoviePage(movie);
  });

  poster.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openMoviePage(movie);
    }
  });

  detailsButton.addEventListener("click", () => {
    openMoviePage(movie);
  });

  return card;
}

// ==========================================
// RENDER MOVIES
// ==========================================

function renderMovies(list) {
  movieGrid.innerHTML = "";

  if (!list.length) {
    showMessage(
      movieGrid,
      "No movies found. Try another search."
    );
    return;
  }

  list.forEach(movie => {
    movieGrid.appendChild(createMovieCard(movie));
  });
}

// ==========================================
// LOAD TRENDING
// ==========================================

async function loadTrending() {
  showMessage(movieGrid, "Loading trending movies...");

  try {
    const data = await fetchTMDB("/trending/movie/day");

    currentMovies = (data.results || []).map(formatMovie);

    applyCategory();

  } catch (error) {
    console.error("Trending Error:", error);
    showMessage(movieGrid, error.message);
  }
}

// ==========================================
// LOAD UPCOMING
// ==========================================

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
      upcomingGrid.appendChild(createMovieCard(movie));
    });

  } catch (error) {
    console.error("Upcoming Error:", error);
    showMessage(upcomingGrid, error.message);
  }
}

// ==========================================
// CATEGORY FILTER
// ==========================================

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

// ==========================================
// SEARCH MOVIES
// ==========================================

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
    console.error("Search Error:", error);
    showMessage(movieGrid, error.message);
  }
}

// ==========================================
// TRAILER PLAYER
// ==========================================

function renderTrailerSection(videoData) {
  const videos = (videoData.results || []).filter(video =>
    video.site === "YouTube" &&
    (
      video.type === "Trailer" ||
      video.type === "Teaser"
    ) &&
    video.key
  );

  function getTrailer(language) {
    const filtered = videos.filter(video =>
      video.iso_639_1 === language
    );

    filtered.sort((a, b) => {
      if (a.official !== b.official) {
        return Number(b.official) - Number(a.official);
      }

      if (a.type !== b.type) {
        return a.type === "Trailer" ? -1 : 1;
      }

      return new Date(b.published_at || 0) -
        new Date(a.published_at || 0);
    });

    return filtered[0];
  }

  const hindiTrailer = getTrailer("hi");
  const englishTrailer = getTrailer("en");

  function trailerPlayer(trailer, language) {
    const id = language.toLowerCase();

    return `
      <div class="trailer-item" style="margin:22px 0;">

        <h3>${language} Trailer</h3>

        <div
          id="${id}TrailerPlayer"
          style="
            position:relative;
            width:100%;
            aspect-ratio:16/9;
            background:#151515;
            border-radius:12px;
            overflow:hidden;
          ">

          ${trailer ? `
            <iframe
              src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}"
              title="${language} Movie Trailer"
              style="width:100%;height:100%;border:0;"
              allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share"
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen>
            </iframe>
          ` : `
            <div style="
              height:100%;
              display:flex;
              align-items:center;
              justify-content:center;
              flex-direction:column;
              color:#aaa;
              text-align:center;
              padding:15px;
            ">
              <span style="font-size:36px;">▶</span>
              <p>${language} trailer is not available yet.</p>
            </div>
          `}

        </div>

        <p
          id="${id}TrailerStatus"
          style="font-size:13px;color:#aaa;">
          ${trailer
            ? `${language} trailer loaded.`
            : `${language} trailer not found. Search YouTube below.`}
        </p>

        <button
          type="button"
          id="search${language}Trailer"
          style="
            padding:10px 16px;
            cursor:pointer;
            border:0;
            border-radius:7px;
            background:#f0c14b;
            color:#111;
          ">
          Search ${language} Trailer
        </button>

      </div>
    `;
  }

  return `
    <section class="trailer-section" style="margin:25px 0;">

      <h2>Watch Movie Trailers</h2>

      ${trailerPlayer(hindiTrailer, "Hindi")}

      ${trailerPlayer(englishTrailer, "English")}

    </section>
  `;
}

// ==========================================
// YOUTUBE TRAILER SEARCH
// ==========================================

function setupTrailerButtons(movieTitle) {
  const languages = [
    { name: "Hindi", code: "hi" },
    { name: "English", code: "en" }
  ];

  languages.forEach(language => {
    const id = language.name.toLowerCase();

    const button = moviePageBody.querySelector(
      `#search${language.name}Trailer`
    );

    const player = moviePageBody.querySelector(
      `#${id}TrailerPlayer`
    );

    const status = moviePageBody.querySelector(
      `#${id}TrailerStatus`
    );

    if (!button || !player) return;

    button.addEventListener("click", async () => {
      button.disabled = true;

      if (status) {
        status.textContent =
          `Searching ${language.name} trailer...`;
      }

      try {
        const data = await fetchTMDB("/youtube/search", {
          query: `${movieTitle} official ${language.name} trailer`,
          language: language.code
        });

        const videoKey = data.results?.[0]?.key;

        if (!videoKey) {
          throw new Error(
            `${language.name} trailer not found.`
          );
        }

        player.innerHTML = `
          <iframe
            src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoKey)}"
            title="${language.name} Movie Trailer"
            style="width:100%;height:100%;border:0;"
            allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share"
            allowfullscreen>
          </iframe>
        `;

        if (status) {
          status.textContent =
            `${language.name} trailer loaded from YouTube.`;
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
}

// ==========================================
// CAST AND CREW
// ==========================================

function renderCreditsSection(credits) {
  const cast = (credits.cast || []).slice(0, 12);
  const crew = credits.crew || [];

  const directors = crew.filter(person =>
    person.job === "Director"
  );

  const writers = crew.filter(person =>
    ["Writer", "Screenplay", "Story"].includes(person.job)
  );

  const directorNames = [
    ...new Set(directors.map(person => person.name))
  ];

  const writerNames = [
    ...new Set(writers.map(person => person.name))
  ];

  return `
    <section class="movie-extra-details" style="margin:30px 0;">

      <h2>Cast & Crew</h2>

      <div style="margin:18px 0;">

        <h3>Director</h3>

        <p style="color:#bbb;">
          ${escapeHTML(
            directorNames.join(", ") || "Not available"
          )}
        </p>

        <h3>Writers</h3>

        <p style="color:#bbb;">
          ${escapeHTML(
            writerNames.join(", ") || "Not available"
          )}
        </p>

      </div>

      <h3>Main Cast</h3>

      <div style="
        display:grid;
        grid-template-columns:repeat(auto-fill,minmax(110px,1fr));
        gap:15px;
        margin-top:15px;
      ">

        ${cast.length ? cast.map(person => `
          <div style="
            min-width:0;
            background:#151515;
            border-radius:10px;
            overflow:hidden;
            padding-bottom:10px;
          ">

            ${person.profile_path ? `
              <img
                src="https://image.tmdb.org/t/p/w185${escapeHTML(person.profile_path)}"
                alt="${escapeHTML(person.name)}"
                loading="lazy"
                style="
                  width:100%;
                  height:145px;
                  object-fit:cover;
                ">
            ` : `
              <div style="
                height:145px;
                background:#292929;
                display:flex;
                align-items:center;
                justify-content:center;
                color:#aaa;
              ">
                No Photo
              </div>
            `}

            <div style="padding:8px;">

              <strong style="font-size:13px;">
                ${escapeHTML(person.name)}
              </strong>

              <p style="
                font-size:12px;
                color:#aaa;
                margin-top:5px;
              ">
                ${escapeHTML(person.character || "")}
              </p>

            </div>

          </div>
        `).join("") : `
          <p>Cast information is not available.</p>
        `}

      </div>

    </section>
  `;
}

// ==========================================
// PRODUCTION DETAILS
// ==========================================

function renderProductionSection(details) {
  const companies = details.production_companies || [];
  const countries = details.production_countries || [];
  const languages = details.spoken_languages || [];

  return `
    <section class="production-section" style="margin:30px 0;">

      <h2>Production Information</h2>

      <h3>Production Companies</h3>

      <div style="
        display:flex;
        flex-wrap:wrap;
        gap:12px;
        margin:12px 0;
      ">

        ${companies.length ? companies.map(company => `
          <div style="
            background:#191919;
            padding:12px;
            border-radius:8px;
            color:#ddd;
          ">
            ${company.logo_path ? `
              <img
                src="https://image.tmdb.org/t/p/w154${escapeHTML(company.logo_path)}"
                alt="${escapeHTML(company.name)}"
                loading="lazy"
                style="
                  max-width:110px;
                  max-height:45px;
                  object-fit:contain;
                  display:block;
                  margin-bottom:7px;
                ">
            ` : ""}

            <span>${escapeHTML(company.name)}</span>
          </div>
        `).join("") : `
          <p>Production information unavailable.</p>
        `}

      </div>

      <h3>Production Countries</h3>

      <p style="color:#bbb;">
        ${escapeHTML(
          countries.map(country => country.name).join(", ") ||
          "Not available"
        )}
      </p>

      <h3>Original Language</h3>

      <p style="color:#bbb;">
        ${escapeHTML(details.original_language || "Not available")}
      </p>

      <h3>Spoken Languages</h3>

      <p style="color:#bbb;">
        ${escapeHTML(
          languages.map(language => language.english_name).join(", ") ||
          "Not available"
        )}
      </p>

      <h3>Movie Status</h3>

      <p style="color:#bbb;">
        ${escapeHTML(details.status || "Not available")}
      </p>

    </section>
  `;
}

// ==========================================
// SIMILAR MOVIES
// ==========================================

function renderSimilarMovies(similarData) {
  const movies = (similarData.results || [])
    .slice(0, 10)
    .map(formatMovie);

  if (!movies.length) {
    return `
      <section style="margin:30px 0;">
        <h2>Similar Movies</h2>
        <p>No similar movies available.</p>
      </section>
    `;
  }

  return `
    <section class="similar-movies" style="margin:30px 0;">

      <h2>Similar Movies</h2>

      <div style="
        display:grid;
        grid-template-columns:repeat(auto-fill,minmax(125px,1fr));
        gap:15px;
        margin-top:15px;
      ">

        ${movies.map(movie => `
          <button
            type="button"
            class="similar-movie-btn"
            data-movie-id="${Number(movie.id)}"
            style="
              border:0;
              background:#171717;
              color:white;
              text-align:left;
              padding:8px;
              border-radius:10px;
              cursor:pointer;
              min-width:0;
            ">

            ${movie.poster ? `
              <img
                src="${escapeHTML(movie.poster)}"
                alt="${escapeHTML(movie.title)}"
                loading="lazy"
                style="
                  width:100%;
                  border-radius:7px;
                  aspect-ratio:2/3;
                  object-fit:cover;
                ">
            ` : `
              <div style="
                aspect-ratio:2/3;
                background:#292929;
                border-radius:7px;
              "></div>
            `}

            <strong style="
              display:block;
              margin-top:8px;
              font-size:13px;
            ">
              ${escapeHTML(movie.title)}
            </strong>

            <span style="
              font-size:12px;
              color:#aaa;
            ">
              ${escapeHTML(movie.year)}
            </span>

          </button>
        `).join("")}

      </div>

    </section>
  `;
}

// ==========================================
// INDIA WATCH PROVIDERS
// ==========================================

function renderWatchProviders(providerData) {
  const india = providerData?.results?.IN;

  if (!india) {
    return `
      <section class="watch-section" style="margin:25px 0;">
        <h2>Watch Options in India</h2>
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
      <div style="margin:18px 0;">

        <h3>${category.title}</h3>

        <div style="
          display:flex;
          flex-wrap:wrap;
          gap:12px;
        ">

          ${providers.map(provider => {
            const logo = provider.logo_path
              ? `https://image.tmdb.org/t/p/w92${provider.logo_path}`
              : "";

            return `
              <a
                href="${escapeHTML(watchLink)}"
                target="_blank"
                rel="noopener noreferrer"
                title="View ${escapeHTML(provider.provider_name)} options"
                style="
                  display:flex;
                  align-items:center;
                  gap:8px;
                  padding:8px;
                  text-decoration:none;
                  border:1px solid #8885;
                  border-radius:9px;
                  color:inherit;
                ">

                ${logo ? `
                  <img
                    src="${escapeHTML(logo)}"
                    alt=""
                    style="
                      width:38px;
                      height:38px;
                      object-fit:contain;
                      border-radius:7px;
                    ">
                ` : ""}

                <span>
                  ${escapeHTML(provider.provider_name)}
                </span>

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
    <section class="watch-section" style="margin:25px 0;">

      <h2>Watch Options in India</h2>

      ${sections}

      ${watchLink ? `
        <a
          href="${escapeHTML(watchLink)}"
          target="_blank"
          rel="noopener noreferrer"
          style="
            display:inline-block;
            padding:12px 18px;
            background:#2563eb;
            color:white;
            text-decoration:none;
            border-radius:8px;
            margin-top:10px;
          ">
          Watch Now / View All Options
        </a>
      ` : ""}

      <p style="font-size:12px;color:#aaa;">
        Availability and playback are controlled by the streaming platform.
      </p>

      <p style="font-size:12px;color:#aaa;">
        Streaming availability data: JustWatch via TMDB.
      </p>

    </section>
  `;
}

// ==========================================
// MOVIE DETAIL PAGE
// ==========================================

async function showMovieDetails(movie) {
  const requestId = ++currentDetailRequest;

  app.classList.add("detail-open");

  moviePageBody.innerHTML = `
    <p style="text-align:center;padding:40px;">
      Loading complete movie details...
    </p>
  `;

  try {
    const [
      details,
      videoData,
      providerData,
      credits,
      similarData
    ] = await Promise.all([

      fetchTMDB(`/movie/${movie.id}`),

      fetchTMDB(`/movie/${movie.id}/videos`),

      fetchTMDB(`/movie/${movie.id}/watch/providers`)
        .catch(error => {
          console.error("Watch Providers Error:", error);
          return { results: {} };
        }),

      fetchTMDB(`/movie/${movie.id}/credits`)
        .catch(error => {
          console.error("Credits Error:", error);
          return { cast: [], crew: [] };
        }),

      fetchTMDB(`/movie/${movie.id}/similar`)
        .catch(error => {
          console.error("Similar Movies Error:", error);
          return { results: [] };
        })

    ]);

    if (requestId !== currentDetailRequest) return;

    const fullMovie = formatMovie(details);

    const trailerHTML = renderTrailerSection(videoData);

    const watchHTML = renderWatchProviders(providerData);

    const creditsHTML = renderCreditsSection(credits);

    const productionHTML = renderProductionSection(details);

    const similarHTML = renderSimilarMovies(similarData);

    const genres = (details.genres || [])
      .map(genre => genre.name)
      .join(", ");

    const companies = (details.production_companies || [])
      .map(company => company.name)
      .join(", ");

    const releaseDate = details.release_date || "Not available";

    const tagline = details.tagline || "";

    const budget = details.budget
      ? "$" + Number(details.budget).toLocaleString("en-US")
      : "Not available";

    const revenue = details.revenue
      ? "$" + Number(details.revenue).toLocaleString("en-US")
      : "Not available";

    moviePageBody.innerHTML = `
      <div class="movie-page-content">

        <div class="movie-detail-top">

          <img
            class="movie-detail-poster"
            src="${escapeHTML(fullMovie.poster)}"
            alt="${escapeHTML(fullMovie.title)}">

          <div class="movie-detail-info">

            <h1>${escapeHTML(fullMovie.title)}</h1>

            ${tagline ? `
              <p style="color:#aaa;font-style:italic;">
                ${escapeHTML(tagline)}
              </p>
            ` : ""}

            <p>
              Year: ${escapeHTML(fullMovie.year)}
            </p>

            <p>
              Release Date: ${escapeHTML(releaseDate)}
            </p>

            <p>
              Rating: ⭐ ${escapeHTML(fullMovie.rating)}/10
            </p>

            <p>
              Duration: ${escapeHTML(fullMovie.duration)}
            </p>

            <p>
              Genres: ${escapeHTML(genres || "Not available")}
            </p>

            <p>
              Status: ${escapeHTML(details.status || "Not available")}
            </p>

          </div>

        </div>

        <div class="movie-detail-overview" style="margin:25px 0;">

          <h2>Overview</h2>

          <p>
            ${escapeHTML(fullMovie.description)}
          </p>

        </div>

        <section style="
          margin:25px 0;
          padding:18px;
          background:#151515;
          border-radius:12px;
        ">

          <h2>Movie Information</h2>

          <p>
            <strong>Original Title:</strong>
            ${escapeHTML(details.original_title || fullMovie.title)}
          </p>

          <p>
            <strong>Original Language:</strong>
            ${escapeHTML(details.original_language || "Not available")}
          </p>

          <p>
            <strong>Budget:</strong>
            ${escapeHTML(budget)}
          </p>

          <p>
            <strong>Revenue:</strong>
            ${escapeHTML(revenue)}
          </p>

          <p>
            <strong>Production:</strong>
            ${escapeHTML(companies || "Not available")}
          </p>

        </section>

        ${creditsHTML}

        ${trailerHTML}

        ${watchHTML}

        ${productionHTML}

        ${similarHTML}

        <p style="
          color:#888;
          font-size:12px;
          margin:25px 0;
        ">
          Movie information provided by TMDB.
          Streaming availability provided by JustWatch via TMDB.
        </p>

      </div>
    `;

    setupTrailerButtons(fullMovie.title);

    // Similar movie click events
    moviePageBody
      .querySelectorAll(".similar-movie-btn")
      .forEach(button => {

        button.addEventListener("click", async () => {
          const movieId = button.dataset.movieId;

          if (!movieId) return;

          window.scrollTo({
            top: 0,
            behavior: "smooth"
          });

          try {
            const newMovie = await fetchTMDB(
              `/movie/${movieId}`
            );

            openMoviePage(formatMovie(newMovie));

          } catch (error) {
            console.error("Similar Movie Error:", error);
          }
        });

      });

  } catch (error) {
    console.error("Movie Details Error:", error);

    if (requestId !== currentDetailRequest) return;

    moviePageBody.innerHTML = `
      <p style="
        padding:25px;
        color:#ff9999;
      ">
        ${escapeHTML(
          error.message ||
          "Movie details could not be loaded."
        )}
      </p>
    `;
  }
}

// ==========================================
// BACK TO MOVIE LIST
// ==========================================

backToMovies.addEventListener("click", () => {
  currentDetailRequest++;

  app.classList.remove("detail-open");

  window.scrollTo({
    top: previousScrollPosition,
    behavior: "instant"
  });
});

// ==========================================
// SEARCH EVENTS
// ==========================================

searchBtn.addEventListener("click", searchMovies);

searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchMovies();
  }
});

// ==========================================
// CATEGORY BUTTONS
// ==========================================

document.querySelectorAll("[data-category]").forEach(button => {
  button.addEventListener("click", () => {
    currentCategory = button.dataset.category;
    applyCategory();
  });
});

// ==========================================
// MOBILE MENU
// ==========================================

const menuBtn = document.getElementById("menuBtn");

const navLinks = document.querySelector(".nav-links");

if (menuBtn && navLinks) {
  menuBtn.addEventListener("click", () => {
    navLinks.classList.toggle("open");
  });

  navLinks.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
    });
  });
}

// ==========================================
// START CINEFIND
// ==========================================

loadTrending();
loadUpcoming();
