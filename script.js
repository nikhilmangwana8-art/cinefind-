
const SUPABASE_FUNCTION =
  "https://atbuqizrkqkfbspmcexk.supabase.co/functions/v1/tmdb-proxy";

const SUPABASE_KEY = "sb_publishable_oi7z6CvA5kI_qeaud_7-VQ_jDEGdRBn";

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

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.status_message || data.error || "Movie data could not be loaded.");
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

    const poster = movie.poster || "";

    card.innerHTML = `
      <img class="movie-poster"
        src="${escapeHTML(poster)}"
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
      query: query,
      include_adult: "false"
    });

    currentMovies = (data.results || []).map(formatMovie);
    currentCategory = "all";
    renderMovies(currentMovies);
  } catch (error) {
    showMessage(movieGrid, error.message);
  }
}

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

    const trailer = (videoData.results || []).find(video =>
      video.site === "YouTube" &&
      (video.type === "Trailer" || video.type === "Teaser")
    );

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
        (details.genres || []).map(g => g.name).join(", ") || "Not available"
      )}</p>
      <p>${escapeHTML(fullMovie.description)}</p>

      ${
        trailer
          ? `<p>
              <a href="https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}"
                target="_blank" rel="noopener noreferrer">
                Watch Trailer
              </a>
            </p>`
          : "<p>Trailer not available.</p>"
      }
    `;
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
