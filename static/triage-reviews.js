(function () {
    "use strict";

    var reviewEndpoint = "/api/admin/triage/reviews";
    var labels = {
        low: "Low Urgency",
        consultation: "Medical Consultation Recommended",
        urgent: "Urgent Care Required"
    };

    function element(tag, text, className) {
        var node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    async function request(url, options) {
        var response = await fetch(url, Object.assign({
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" }
        }, options || {}));
        var result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || result.detail || "The request could not be completed.");
        }
        return result;
    }

    function addAdminReviewSection() {
        var page = document.getElementById("sp-admin");
        var side = page && page.querySelector(".dside");
        var main = side && side.nextElementSibling;
        if (!side || !main) return false;
        if (side.querySelector("[data-triage-review-link]")) return true;

        var link = element("a", "🩺 Triage reviews");
        link.href = "#";
        link.dataset.triageReviewLink = "true";
        var logoutLink = Array.from(side.querySelectorAll("a")).find(function (item) {
            return /logout/i.test(item.textContent);
        });
        side.insertBefore(link, logoutLink || null);

        var panel = element("section", null, "triage-review-admin dcard");
        panel.hidden = true;
        panel.setAttribute("aria-labelledby", "triage-review-title");
        var heading = element("h2", "Unrecognized symptom submissions");
        heading.id = "triage-review-title";
        panel.appendChild(heading);
        panel.appendChild(element(
            "p",
            "Only qualified clinicians should assign categories. Saved labels are for offline evaluation and do not automatically train the demo model.",
            "note"
        ));
        var status = element("p", "", "note");
        status.setAttribute("role", "status");
        panel.appendChild(status);
        var list = element("div");
        panel.appendChild(list);
        main.appendChild(panel);

        async function refresh() {
            status.textContent = "Loading review requests…";
            try {
                var result = await request(reviewEndpoint);
                list.replaceChildren();
                status.textContent = result.reviews.length
                    ? ""
                    : "No consented submissions are awaiting review.";
                result.reviews.forEach(function (review) {
                    var card = element("article", null, "dcard");
                    card.appendChild(element("h3", "Submission #" + review.id + " · " + review.status));
                    card.appendChild(element(
                        "p",
                        review.language + " · Submitted " + String(review.created_at || "").replace("T", " ")
                    ));
                    card.appendChild(element("p", review.symptom_text));
                    if (review.status === "reviewed") {
                        card.appendChild(element(
                            "p",
                            "Clinician-reviewed category: " + (labels[review.label] || review.label || "—")
                                + " · " + String(review.reviewed_at || "").replace("T", " ")
                        ));
                    } else {
                        var form = element("form", null, "triage-review-label-form");
                        var label = element("label", "Clinician-reviewed category");
                        var select = document.createElement("select");
                        select.name = "label";
                        select.required = true;
                        select.appendChild(new Option("Choose a category", ""));
                        Object.keys(labels).forEach(function (key) {
                            select.appendChild(new Option(labels[key], key));
                        });
                        label.appendChild(select);
                        form.appendChild(label);

                        var confirmation = element("label", "A qualified clinician has reviewed this submission.");
                        var checkbox = document.createElement("input");
                        checkbox.type = "checkbox";
                        checkbox.name = "clinician_reviewed";
                        checkbox.required = true;
                        confirmation.prepend(checkbox);
                        form.appendChild(confirmation);

                        var submit = element("button", "Save review label", "primary");
                        submit.type = "submit";
                        form.appendChild(submit);
                        form.addEventListener("submit", async function (event) {
                            event.preventDefault();
                            status.textContent = "Saving…";
                            try {
                                await request(reviewEndpoint + "/" + review.id, {
                                    method: "PATCH",
                                    body: JSON.stringify({
                                        label: select.value,
                                        clinician_reviewed: checkbox.checked
                                    })
                                });
                                status.textContent = "Clinician-reviewed label saved for offline evaluation only.";
                                await refresh();
                            } catch (error) {
                                status.textContent = error.message;
                            }
                        });
                        card.appendChild(form);
                    }
                    list.appendChild(card);
                });
            } catch (error) {
                status.textContent = error.message;
                list.replaceChildren();
            }
        }

        function closePanel() {
            panel.hidden = true;
            Array.from(main.children).forEach(function (child) {
                if (child.dataset.triageReviewHidden !== undefined) {
                    child.hidden = child.dataset.triageReviewHidden === "true";
                    delete child.dataset.triageReviewHidden;
                }
            });
        }

        link.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            Array.from(side.querySelectorAll("a")).forEach(function (item) {
                item.classList.toggle("on", item === link);
            });
            Array.from(main.children).forEach(function (child) {
                if (child !== panel) {
                    child.dataset.triageReviewHidden = String(child.hidden);
                    child.hidden = true;
                }
            });
            main.classList.remove("sec-mode");
            panel.hidden = false;
            void refresh();
        });
        side.addEventListener("click", function (event) {
            if (!event.target.closest("[data-triage-review-link]")) closePanel();
        });
        return true;
    }

    if (!addAdminReviewSection()) {
        var observer = new MutationObserver(function () {
            if (addAdminReviewSection()) observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }
})();
