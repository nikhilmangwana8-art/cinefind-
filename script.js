
const SUPABASE_FUNCTION =
  "https://atbuqizrkqkfbspmcexk.supabase.co/functions/v1/tmdb-proxy";

const SUPABASE_KEY =
  "sb_publishable_oi7z6CvA5kI_qeaud7-VQ_jDEGdRBn";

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

// TMDB API CONNECTION
async function fetchTMDB(endpoint, params = {}) {
  const url = new URL(SUPABASE_FUNCTION);

  // Keep the original endpoint format
  url.searchParams.set("endpoint", endpoint);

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

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("Invalid response from movie server.");
  }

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

// FORMAT MOVIE DATA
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

// RENDER TRENDING MOVIES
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

// LOAD TRENDING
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

// LOAD UPCOMING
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
    console.error("Upcoming Error:", error);
    showMessage(upcomingGrid, error.message);
  }
}

// CATEGORY FILTER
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

// SEARCH MOVIES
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
      query: query,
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

// SORT TMDB TRAILERS
function chooseTrailer(videos, language) {
  const matches = videos.filter(video =>
    video.site === "YouTube" &&
    (video.type === "Trailer" || video.type === "Teaser") &&
    video.key &&
    video.iso_639_1 === language
  );

  matches.sort((a, b) => {
    if (a.official !== b.official) {
      return Number(b.official) - Number(a.official);
    }

    if (a.type !== b.type) {
      return a.type === "Trailer" ? -1 : 1;
    }

    return new Date(b.published_at || 0) -
      new Date(a.published_at || 0);
  });

  return matches[0] || null;
}

// CREATE HINDI AND ENGLISH TRAILER SECTION
function renderTrailerSection(videoData) {
  const videos = videoData.results || [];

  const hindiTrailer = chooseTrailer(videos, "hi");
  const englishTrailer = chooseTrailer(videos, "en");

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
          ? "Trailer loaded. Choose a language to switch."
          : "Choose Hindi or English to search for a trailer."}
      </p>

    </section>
  `;
}

// HINDI AND ENGLISH YOUTUBE TRAILER SEARCH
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
        // If TMDB does not have this language,
        // search YouTube through Supabase proxy.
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

          button.dataset.videoKey = videoKey;
        }

        frame.src =
          `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoKey)}`;

        if (status) {
          status.textContent =
            `${language === "hi" ? "Hindi" : "English"} trailer loaded from YouTube.`;
        }

      } catch (error) {
        console.error("Trailer Error:", error);

        if (status) {
          status.textContent =
            error.message || "Trailer search failed.";
        }

      } finally {
        button.disabled = false;
      }
    });
  });

  // Highlight the initially loaded trailer button
  const initialButton = [...buttons].find(button =>
    button.dataset.videoKey &&
    frame &&
    frame.src.includes(encodeURIComponent(button.dataset.videoKey))
  );

  if (initialButton) {
    initialButton.style.background = "#2563eb";
    initialButton.style.color = "#ffffff";
  }
}

// MOVIE DETAILS
async function showMovieDetails(movie) {
  modalBody.innerHTML = "<p>Loading movie details...</p>";

  modal.classList.add("active");
  modal.style.display = "flex";

  try {
    const [details, videoData] = await Promise.all([
      fetchTMDB(`/movie/${movie.id}`),
      fetchTMDB(`/movie/${movie.id}/videos`)
    ]);

    const fullMovie = formatMovie(details);

    const trailerHTML = renderTrailerSection(videoData);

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
    `;

    setupTrailerButtons(fullMovie.title);

  } catch (error) {
    console.error("Movie Details Error:", error);

    modalBody.innerHTML =
      `<p>${escapeHTML(error.message)}</p>`;
  }
}

// CLOSE MODAL
function closeModal() {
  modal.classList.remove("active");
  modal.style.display = "none";

  const frame = modalBody.querySelector("#movieTrailerFrame");

  if (frame) {
    frame.src = "about:blank";
  }
}

modalClose.addEventListener("click", closeModal);

modal.addEventListener("click", event => {
  if (event.target === modal) {
    closeModal();
  }
});

// SEARCH EVENTS
searchBtn.addEventListener("click", searchMovies);

searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchMovies();
  }
});

// CATEGORY BUTTONS
document.querySelectorAll("[data-category]").forEach(button => {
  button.addEventListener("click", () => {
    currentCategory = button.dataset.category;
    applyCategory();
  });
});

// START CINEFIND
loadTrending();
loadUpcoming();
