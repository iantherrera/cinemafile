import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import MovieCards from './MovieCard';
import { AuthProvider } from '../../auth/AuthContext';
import { api } from '../../auth/api';

vi.mock('../../auth/api', () => ({
    api: {
        me: vi.fn(),
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
        getUserData: vi.fn(),
        saveMovieData: vi.fn(),
        resetMovieData: vi.fn(),
    },
}));

const movie = (imdbId, movieTitle, checked, favorite) => ({
    imdbId, movieTitle, checked, favorite,
    rank: imdbId.slice(2), year: '1941', overview: 'x', posterPath: '/x.jpg',
});

// One film for each combination the bar can ask for.
const MOVIES = [
    movie('tt1', 'Citizen Kane', false, false),
    movie('tt2', 'The Godfather', true, false),
    movie('tt3', 'Casablanca', false, true),
    movie('tt4', 'Raging Bull', true, true),
];

const chips = () => within(screen.getByRole('group', { name: /show/i }));
const allChip = () => chips().getByLabelText(/all/i);
const viewedChip = () => chips().getByLabelText(/viewed/i);
const favoriteChip = () => chips().getByLabelText(/favorite/i);
const titlesOnScreen = () => [...document.querySelectorAll('.movieCard .title')].map((t) => t.textContent);

async function renderList(movies = MOVIES) {
    api.me.mockResolvedValue({ user: { id: '1', userName: 'alice' } });
    api.getUserData.mockResolvedValue({ movieData: movies.map((m) => ({ ...m })) });
    api.saveMovieData.mockResolvedValue({ matchedCount: 1, modifiedCount: 1 });

    render(
        <MemoryRouter>
            <AuthProvider><MovieCards /></AuthProvider>
        </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByText('Citizen Kane')).toBeInTheDocument());
}

describe('filtering the list', () => {
    beforeEach(() => {
        Object.values(api).forEach((fn) => fn.mockReset());
    });

    it('shows everything until a chip is ticked', async () => {
        await renderList();
        expect(titlesOnScreen()).toHaveLength(4);
        expect(screen.getByRole('status')).toHaveTextContent('4 of 4');
        expect(allChip()).toBeChecked();
    });

    it('drops All as soon as a filter is applied', async () => {
        await renderList();
        await userEvent.click(viewedChip());

        await waitFor(() => expect(allChip()).not.toBeChecked());
    });

    it('lights All again once the last filter comes off', async () => {
        await renderList();
        await userEvent.click(viewedChip());
        await waitFor(() => expect(allChip()).not.toBeChecked());

        // All is not stored, so it has to follow the filters back to nothing
        // rather than waiting to be ticked.
        await userEvent.click(viewedChip());
        await waitFor(() => expect(allChip()).toBeChecked());
    });

    it('clears every filter when All is ticked', async () => {
        await renderList();
        await userEvent.click(viewedChip());
        await userEvent.click(favoriteChip());
        await waitFor(() => expect(titlesOnScreen()).toEqual(['Raging Bull']));

        await userEvent.click(allChip());

        await waitFor(() => expect(titlesOnScreen()).toHaveLength(4));
        expect(viewedChip()).not.toBeChecked();
        expect(favoriteChip()).not.toBeChecked();
    });

    it('stays on All when All is clicked again', async () => {
        await renderList();
        await userEvent.click(allChip());

        // Unticking it would mean showing nothing, which is not a view anyone
        // asked for.
        await waitFor(() => expect(titlesOnScreen()).toHaveLength(4));
        expect(allChip()).toBeChecked();
    });

    it('narrows to the viewed films', async () => {
        await renderList();
        await userEvent.click(viewedChip());

        await waitFor(() => expect(titlesOnScreen()).toEqual(['The Godfather', 'Raging Bull']));
        expect(screen.queryByText('Citizen Kane')).not.toBeInTheDocument();
    });

    it('narrows to the favourites', async () => {
        await renderList();
        await userEvent.click(favoriteChip());

        await waitFor(() => expect(titlesOnScreen()).toEqual(['Casablanca', 'Raging Bull']));
    });

    it('asks for both at once, not either', async () => {
        await renderList();
        await userEvent.click(viewedChip());
        await userEvent.click(favoriteChip());

        // The film that is only viewed and the one that is only a favourite
        // both drop out; a union would have kept all three.
        await waitFor(() => expect(titlesOnScreen()).toEqual(['Raging Bull']));
        expect(screen.getByRole('status')).toHaveTextContent('1 of 4');
    });

    it('says so when nothing matches instead of showing a blank page', async () => {
        await renderList([movie('tt1', 'Citizen Kane', false, false)]);
        await userEvent.click(favoriteChip());

        await waitFor(() => expect(screen.getByText(/nothing in your list is marked/i)).toBeInTheDocument());
        expect(titlesOnScreen()).toHaveLength(0);
    });

    it('is a view of the list, not an edit to it', async () => {
        await renderList();
        await userEvent.click(viewedChip());
        await waitFor(() => expect(titlesOnScreen()).toHaveLength(2));

        // Narrowing what is on screen must not rewrite what is stored, or
        // filtering would delete the films it hides.
        expect(api.saveMovieData).not.toHaveBeenCalled();
    });

    it('clears the filter on reset, which would otherwise empty the page', async () => {
        await renderList();
        api.resetMovieData.mockResolvedValue({ movieData: MOVIES.map((m) => ({ ...m, checked: false, favorite: false })) });

        await userEvent.click(viewedChip());
        await waitFor(() => expect(titlesOnScreen()).toHaveLength(2));

        await userEvent.click(screen.getByRole('button', { name: /reset list/i }));

        await waitFor(() => expect(titlesOnScreen()).toHaveLength(4));
        expect(viewedChip()).not.toBeChecked();
    });

    it('keeps filtering when the view switches to the list', async () => {
        await renderList();
        await userEvent.click(favoriteChip());
        await userEvent.click(screen.getByRole('button', { name: /listview/i }));

        await waitFor(() => expect(document.getElementById('listViewContainer')).toBeInTheDocument());
        expect(titlesOnScreen()).toEqual(['Casablanca', 'Raging Bull']);
    });

    it('drops a card out of view when its own chip is unticked', async () => {
        await renderList();
        await userEvent.click(viewedChip());
        await waitFor(() => expect(titlesOnScreen()).toHaveLength(2));

        const card = screen.getByText('The Godfather').closest('.movieCard');
        await userEvent.click(within(card).getByLabelText(/viewed/i));

        await waitFor(() => expect(titlesOnScreen()).toEqual(['Raging Bull']));
    });
});
