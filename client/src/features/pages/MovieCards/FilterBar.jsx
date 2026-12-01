import React from "react";

// The chips here are the same control as the ones on a card, so ticking
// Favorite in the bar narrows the list to the cards whose Favorite is ticked.
export default function FilterBar({ filters, setFilters, shown, total, isListView }) {
    const toggle = (key) => setFilters((current) => ({ ...current, [key]: !current[key] }));
    const clear = () => setFilters({ viewed: false, favorite: false });

    // All is not a filter of its own -- it is what no filter looks like, so it
    // lights on its own once the last one is off and clearing is all it does.
    const showingAll = !filters.viewed && !filters.favorite;

    return (
        <div className="filterBar" data-view={isListView ? "list" : "gallery"}>
            <span className="filterLabel" id="filterLabel">Show:</span>

            <div className="filterChips" role="group" aria-labelledby="filterLabel">
                <label className="checkLabel">
                    <input
                        className="checkbox"
                        type="checkbox"
                        checked={showingAll}
                        onChange={clear}
                    />
                    All
                </label>
                <label className="checkLabel">
                    <input
                        className="checkbox"
                        type="checkbox"
                        checked={filters.viewed}
                        onChange={() => toggle("viewed")}
                    />
                    Viewed
                </label>
                <label className="checkLabel">
                    <input
                        className="checkbox"
                        type="checkbox"
                        checked={filters.favorite}
                        onChange={() => toggle("favorite")}
                    />
                    Favorite
                </label>
            </div>

            <p className="filterCount" role="status">{shown} of {total}</p>
        </div>
    );
}
