create_button = document.querySelector(".create-game");
create_button.addEventListener("click", function() {
    // Shows the new game options when the "Create" button is clicked
    document.querySelector(".play-local").classList.remove("hidden");
    document.querySelector(".play-online").classList.remove("hidden");
    document.querySelector(".join-game").classList.add("hidden");
    document.querySelector(".create-game").classList.add("hidden");
});

join_button = document.querySelector(".join-game");
join_button.addEventListener("click", function () {
    // Attempts to join a game with the provided game code
    const gameCode = document.querySelector("#join-game-code").value;
    // Do API stuff

});


join_button = document.querySelector(".play-local");
join_button.addEventListener("click", function () {
    // Attempts to join a game with the provided game code
    const gameCode = "0000";
    // Do API stuff

});


join_button = document.querySelector(".play-online");
join_button.addEventListener("click", function () {
    // Attempts to join a game with the provided game code
    const gameCode = document.querySelector("#join-game-code").value;
    // Do API stuff

});

