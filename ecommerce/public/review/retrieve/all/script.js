// TODO: Implement the necessary code to retrieve and
// display all reviews for a product, along with their comments.
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/auth/login";
        return;
    }
    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    // Shows the result of the update/delete page after it redirects back here
    const flash = localStorage.getItem("reviewFlashMessage");
    if (flash) {
        showMessage(flash, "success");
        localStorage.removeItem("reviewFlashMessage");
    }

    loadReviews();
});


function loadReviews() {
    const token = localStorage.getItem("token");

    // The member is taken from the token on the server; get_reviews returns only their reviews.
    fetch("/api/review/retrieve/all", {
        headers: { Authorization: `Bearer ${token}` },
    })
        .then(function (response) {
            return response.json();
        })
        .then(function (data) {
            if (data.success) {
                renderReviews(data.reviews);
            } else {
                showMessage(data.message, "error");
            }
        })
        .catch(function (error) {
            console.error(error);
            showMessage("Could not reach the server. Please try again.", "error");
        });
}

function renderReviews(reviews) {
    const list = document.getElementById("reviewList");
    list.innerHTML = "";

    if (reviews.length === 0) {
        list.innerHTML = `
            <div class="no-results">
                <div class="no-results-icon">📝</div>
                <h3>You have not written any reviews yet</h3>
                <p>Go to the Products page and click "Write a Review".</p>
            </div>`;
        return;
    }

    reviews.forEach(function (review) {
        const card = document.createElement("div");
        card.className = "review-card";

        // textContent, not innerHTML, so review text is never run as HTML
        const title = document.createElement("h3");
        title.textContent = review.productName;

        const rating = document.createElement("div");
        rating.className = "review-rating";
        rating.textContent = "★".repeat(review.rating) + "☆".repeat(5 - review.rating) + ` (${review.rating}/5)`;

        const text = document.createElement("p");
        text.className = "review-text";
        text.textContent = review.reviewText || "(No review text)";

        const date = document.createElement("div");
        date.className = "review-date";
        date.textContent = "Last Updated: " + review.updatedAt; // already formatted by get_reviews

        const actions = document.createElement("div");
        actions.className = "review-actions";

        const updateBtn = document.createElement("button");
        updateBtn.className = "btn-review";
        updateBtn.textContent = "Update";
        updateBtn.addEventListener("click", function () {
            goToPage("/review/update", review);
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.className = "btn-review btn-delete";
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", function () {
            goToPage("/review/delete", review);
        });

        actions.append(updateBtn, deleteBtn);
        card.append(title, rating, text, date, actions);
        list.appendChild(card);
    });
}

// Same idea as the product page's "Write a Review" button:
// save the chosen review, then open the update or delete page.
function goToPage(path, review) {
    localStorage.setItem("selectedReview", JSON.stringify(review));
    window.location.href = path;
}

function showMessage(text, type) {
    const el = document.getElementById("message");
    el.textContent = text;
    el.className = `message ${type}`;
}

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}
