// TODO: Implement the code for the review update functionality
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/auth/login";
        return;
    }
    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    // The "Update" button on My Reviews saves the review before redirecting here
    const review = JSON.parse(localStorage.getItem("selectedReview"));
    if (!review) {
        showMessage("Please choose a review from the My Reviews page first.", "error");
        document.getElementById("reviewForm").classList.add("hidden");
        return;
    }

    // Fill the form with the current values
    document.getElementById("productName").textContent = review.productName;
    document.getElementById("rating").value = review.rating;
    document.getElementById("reviewText").value = review.reviewText || "";

    document.getElementById("reviewForm").addEventListener("submit", (event) => {
        event.preventDefault(); // stop the browser from reloading the page
        updateReview(review.reviewId);
    });
});


function updateReview(reviewId) {
    const token = localStorage.getItem("token");
    const rating = document.getElementById("rating").value;
    const reviewText = document.getElementById("reviewText").value;

    // No validation here on purpose: update_review in the database checks everything
    // (including that this review belongs to you), and its message is shown below.
    fetch("/api/review/update", {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
            reviewId: reviewId,
            rating: rating === "" ? null : rating,
            reviewText: reviewText,
        }),
    })
        .then(function (response) {
            return response.json();
        })
        .then(function (data) {
            if (data.success) {
                localStorage.removeItem("selectedReview");
                localStorage.setItem("reviewFlashMessage", data.message);
                window.location.href = "/review/retrieve/all";
            } else {
                showMessage(data.message, "error");
            }
        })
        .catch(function (error) {
            console.error(error);
            showMessage("Could not reach the server. Please try again.", "error");
        });
}

function showMessage(text, type) {
    const el = document.getElementById("message");
    el.textContent = text; // textContent, not innerHTML, so text is never run as HTML
    el.className = `message ${type}`;
}

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}