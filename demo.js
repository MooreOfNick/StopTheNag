function check(id, passed, yes, no) {
  const field = document.getElementById(id);
  field.textContent = passed ? yes : no;
  field.classList.toggle("pass", Boolean(passed));
}

function showResults() {
  const hidden = id => getComputedStyle(document.getElementById(id)).display === "none";
  const notice = hidden("privacy-policy-banner");
  const banner = hidden("branch-banner-iframe");
  const blocked = !window.sampleRan && window.sampleFailed && window.ordinaryRan;
  check("first", notice, "Hidden", "Visible");
  check("second", banner, "Hidden", "Visible");
  check("third", blocked, "Likely blocked", window.sampleRan ? "Ran" : "Unavailable");
  check("fourth", window.ordinaryRan, "Ran", "Unavailable");

  const result = document.getElementById("result");
  if (!window.ordinaryRan) {
    result.textContent = "Test incomplete. Check your connection and reload.";
  } else if (notice && banner && blocked) {
    result.textContent = "Blocking looks good";
  } else if (!notice && !banner && window.sampleRan) {
    result.textContent = "No blocking detected";
  } else {
    result.textContent = "Some checks didn’t pass";
  }
}

window.addEventListener("pageshow", showResults);
