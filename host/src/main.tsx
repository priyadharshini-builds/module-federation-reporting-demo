// Async boundary: lets Module Federation negotiate shared singletons
// (react, react-dom) before any application code imports them.
import('./bootstrap');
