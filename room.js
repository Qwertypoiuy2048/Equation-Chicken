create_button = document.querySelector(".create");
create_button.addEventListener("click", function() {
    // Shows the new game options when the "Create" button is clicked
    document.querySelector(".play-local").classList.remove("hidden");
    document.querySelector(".play-online").classList.remove("hidden");
    document.querySelector(".join-game").classList.add("hidden");
    document.querySelector(".create").classList.add("hidden");
});

join_button = document.querySelector(".join");
join_button.addEventListener("click", function() {
    // Attempts to join a game with the provided game code
    const gameCode = document.querySelector("#join-game-code").value;
    // Do API stuff

});

