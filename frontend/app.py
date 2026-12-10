import sys
from pathlib import Path

import streamlit as st
from streamlit.components.v1 import declare_component

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from frontend.bridge import dashboard_data, handle_action

BUNDLE = Path(__file__).with_name("component_dist")

favicon = BUNDLE / "propertyiq-favicon.svg"
st.set_page_config(
    page_title="PropertyIQ",
    page_icon=str(favicon) if favicon.is_file() else None,
    layout="wide",
    initial_sidebar_state="collapsed",
)

if not (BUNDLE / "index.html").is_file():
    st.error("The dashboard bundle is missing. Build the React component using the README commands.")
    st.stop()

st.html("""
<style>
[data-testid="stAppViewContainer"] { background: #070b16; }
[data-testid="stHeader"] { display: none; }
[data-testid="stMainBlockContainer"]:has(iframe[title$=".propertyiq"]) { max-width: none; padding: 0; }
[data-testid="stMain"]:has(iframe[title$=".propertyiq"]) { overflow: clip; }
iframe[title$=".propertyiq"] {
    display: block;
    width: 100%;
    height: 100vh !important;
    height: 100dvh !important;
    border: 0;
}
</style>
""")
render_dashboard = declare_component("propertyiq", path=BUNDLE)

reply = st.session_state.get("component_reply")
action = render_dashboard(data=dashboard_data(), reply=reply, key="propertyiq")
if isinstance(action, dict):
    request_id = action.get("id")
    if isinstance(request_id, str) and request_id and request_id != (reply or {}).get("id"):
        st.session_state.component_reply = handle_action(action)
        st.rerun()
