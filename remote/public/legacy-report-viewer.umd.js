/*!
 * LegacyReportViewer: a stand-in for a typical pre-ESM enterprise UI component.
 *
 * Like many reporting/grid/chart SDKs shipped before ES modules, it is a UMD
 * bundle: under AMD or CommonJS it asks for its dependencies, otherwise it reads
 * them from globals (window.React / window.ReactDOMClient) and registers itself as
 * window.LegacyReportViewer.
 *
 * Module Federation shares React through its own share scope, NOT through
 * window globals, so loaded via a plain <script> tag this bundle finds nothing.
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define(['react', 'react-dom/client'], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('react'), require('react-dom/client'));
  } else {
    root.LegacyReportViewer = factory(root.React, root.ReactDOMClient);
  }
})(typeof self !== 'undefined' ? self : this, function (React, ReactDOMClient) {
  'use strict';

  if (!React || !ReactDOMClient) {
    throw new Error(
      'LegacyReportViewer: window.React / window.ReactDOMClient not found. ' +
        'This UMD bundle expects React on the global scope.'
    );
  }

  var h = React.createElement;

  function Viewer(props) {
    var state = React.useState(1);
    var dir = state[0];
    var setDir = state[1];
    var rows = props.rows.slice().sort(function (a, b) {
      return (a.amount - b.amount) * dir;
    });
    var total = rows.reduce(function (s, r) { return s + r.amount; }, 0);

    return h('div', { className: 'lrv' },
      h('div', { className: 'lrv-title' }, props.title),
      h('table', null,
        h('thead', null, h('tr', null,
          h('th', null, 'Region'),
          h('th', {
            style: { cursor: 'pointer' },
            onClick: function () { setDir(-dir); }
          }, 'Amount ' + (dir === 1 ? '\u25B2' : '\u25BC'))
        )),
        h('tbody', null, rows.map(function (r) {
          return h('tr', { key: r.region }, h('td', null, r.region), h('td', null, r.amount.toLocaleString()));
        })),
        h('tfoot', null, h('tr', null, h('td', null, 'Total'), h('td', null, total.toLocaleString())))
      )
    );
  }

  return {
    version: '3.4.1-legacy',
    reactVersion: React.version,
    /** True when this bundle captured exactly the React instance passed in. */
    isSameReact: function (candidate) { return candidate === React; },
    mount: function (el, options) {
      var root = ReactDOMClient.createRoot(el);
      root.render(h(Viewer, options));
      return {
        update: function (next) { root.render(h(Viewer, next)); },
        destroy: function () { root.unmount(); }
      };
    }
  };
});
