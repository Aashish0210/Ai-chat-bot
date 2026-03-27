import { createRoot } from 'react-dom/client';
import Widget from './Widget';
import './index.css';

// This is the entry point for the standalone widget script
const widgetContainerId = 'tdni-ai-agent-widget';

function initWidget() {
  let container = document.getElementById(widgetContainerId);
  if (!container) {
    container = document.createElement('div');
    container.id = widgetContainerId;
    document.body.appendChild(container);
  }

  const root = createRoot(container);
  root.render(<Widget />);
}

// Global API
interface TDNIWidget {
  open: () => void;
  close: () => void;
  toggle: () => void;
}

declare global {
  interface Window {
    tdniWidget: TDNIWidget;
  }
}

window.tdniWidget = {
  open: () => window.dispatchEvent(new CustomEvent('tdni-widget-open')),
  close: () => window.dispatchEvent(new CustomEvent('tdni-widget-close')),
  toggle: () => window.dispatchEvent(new CustomEvent('tdni-widget-toggle')),
};

if (document.readyState === 'complete') {
  initWidget();
} else {
  window.addEventListener('load', initWidget);
}
