// The back office's only door to the data: pages import from here, never from src/data.
// Today every call answers from the demo (src/data), after a short delay. When Dashboard-Back is
// ready, replace the body of each function with `request('/…')`; the route is written above it.
export * from './admin';
export * from './insights';
export * from './loans';
export * from './support';
export * from './users';
export * from './waitlist';
export { onChange, type ListQuery } from './core';
