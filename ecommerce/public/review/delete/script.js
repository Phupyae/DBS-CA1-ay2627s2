// TODO: Implement the code to delete a review and its associated comments
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/auth/login";
        return;
    }
    const username = localStorage.getItem("username") || "User";
    document.getElementById("navUsername").textContent = username;

    // The "Delete" button on My Reviews saves the review before redirecting here
    const review = JSON.parse(localStorage.getItem("selectedReview"));
    if (!review) {
        showMessage("Please choose a review from the My Reviews page first.", "error");
        document.getElementById("reviewCard").classList.add("hidden");
        return;
    }

    // Show what is about to be deleted (textContent so text is never run as HTML)
    document.getElementById("productName").textContent = review.productName;
    document.getElementById("rating").textContent = "★".repeat(review.rating) + ` (${review.rating}/5)`;
    document.getElementById("reviewText").textContent = review.reviewText || "(No review text)";

    document.getElementById("deleteBtn").addEventListener("click", () => {
        deleteReview(review.reviewId);
    });
});


function deleteReview(reviewId) {
    const token = localStorage.getItem("token");

    // delete_review in the database checks the review is yours
    // and removes its comments; its message is shown below.
    fetch("/api/review/delete", {
        method: "DELETE",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reviewId: reviewId }),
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
    el.textContent = text;
    el.className = `message ${type}`;
}

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}