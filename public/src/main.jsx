import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';
import './data-forms.css';
import './calendar.css';
import './templates.css';
import './layout-overrides.css';

createRoot(document.getElementById('root')).render(<App />);
