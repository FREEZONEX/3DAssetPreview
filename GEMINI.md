# Project Understanding: Babylon.js 3D Model Viewer

## Core Technology

The project is a web-based 3D application built with the **Babylon.js** library. It uses **Vite** as its build tool and development server.

## Main Goal

The primary goal of the application is to load and display a 3D model (`Test2.glb`). The core interactive feature is an "explosion" effect, which separates the model's components. This effect is controlled by a UI slider.

## Project Structure

The project is organized into several modules, each with a specific responsibility:

-   **`index.html`**: The main HTML file that serves as the entry point for the application. It contains the `<canvas>` element for rendering the 3D scene.

-   **`src/main.js`**: The main application script. It initializes the Babylon.js engine and orchestrates the various managers to set up the scene, load the model, and create the UI.

-   **`src/sceneManager.js`**: Responsible for creating and configuring the Babylon.js `Scene`. This includes setting up the environment (skybox, ground), lighting, and post-processing effects like SSAO (Screen Space Ambient Occlusion).

-   **`src/modelManager.js`**: Handles the loading and processing of the 3D model. It iterates through the model's meshes, adjusts their materials, and prepares them for the explosion effect. It employs a **Strategy Pattern** (`ExplosionStrategy`) to allow for different types of explosion animations.

-   **`src/cameraManager.js`**: Manages the `ArcRotateCamera`, which allows users to interact with the 3D scene (rotate, pan, zoom). It also includes functionality to automatically frame the loaded model.

-   **`src/JsonUIManager.js`**: Manages the user interface. A key feature of this manager is that it loads the UI layout from an external JSON file (`public/guiTexture.json`). It then reconstructs interactive controls, like a slider, from the static JSON definition. This is the UI manager currently in use.

-   **`src/uiManager.js`**: An older, programmatic UI manager. It appears to have been superseded by `JsonUIManager.js`.

-   **`src/strategies/`**: This directory contains the different algorithms for the explosion effect:
    -   **`ExplosionStrategy.js`**: The base class (interface) for all explosion strategies.
    -   **`CenterExplosionStrategy.js`**: A simple strategy where each part of the model moves away from a central point.
    -   **`SpaceFillingStrategy.js`**: A more advanced strategy that produces a more uniform, space-filling explosion effect.

-   **`public/`**: This directory holds all static assets, including:
    -   3D models (`.glb`)
    -   Environment textures (`.env`, `.hdr`)
    -   UI definition file (`guiTexture.json`)
    -   SVG icons for the UI buttons.

## Key Features

-   **3D Model Loading**: The application loads models in the `.glb` format.
-   **Interactive Camera**: Users can freely manipulate the camera to view the model from any angle.
-   **Dynamic UI**: The UI is loaded from a JSON file, allowing for easier design iterations without altering the application's code. The UI includes:
    -   A slider to control the intensity of the explosion effect.
    -   A "Home" button to reset the camera to its initial position.
    -   An "Expand" button to toggle fullscreen mode.
-   **Strategy-Based Animation**: The explosion effect is implemented using a Strategy Pattern, making it easy to add new explosion behaviors in the future.
-   **Advanced Rendering**: The scene utilizes post-processing effects like SSAO to enhance visual quality and realism.
