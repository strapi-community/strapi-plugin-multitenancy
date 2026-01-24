/**
 *
 * This component is the skeleton around the actual pages, and should only
 * contain code that should be seen on all pages. (e.g. navigation bar)
 *
 */

import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { PLUGIN_ID } from '../../pluginId';
import HomePage from '../HomePage';

const App = () => {
    return (
        <div>
            <Routes>
                <Route path={`/plugins/${PLUGIN_ID}`} element={<HomePage />} />
                <Route path="*" element={<div>An error occurred</div>} />
            </Routes>
        </div>
    );
};

export default App;
