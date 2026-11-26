/* rate.ts
 * Modification of the slider plugin. Initially the stimulus is hidden, until the
 * participant responds. Then the stimulus is displayed for an interval or until
 * they click to continue.
 * 
 * Copyright (c) 2026, Michael P. Pascale <mpascale@bu.edu>
 * SPDX-License-Identifier: MIT
 * 
 * Derived from jsPsych/packages/plugin-html-slider-response/src/index.ts
 * Copyright (c) 2014-2022 Joshua R. de Leeuw 
 * SPDX-License-Identifier: MIT
 * 
 * Last modified: 2026-11-17
 */

import { JsPsych, type JsPsychPlugin, ParameterType, type TrialType } from "jspsych";

const info = <const>{
  name: "plugin-rate",
  version: VERSION,
  parameters: {
    // The stimuli to display, first the obscured; then the clear.
    stimulus: {
      type: ParameterType.HTML_STRING,
      default: [],
      array: true
    },
    style: {
      type: ParameterType.STRING,
      default: [],
      array: true
    },
    min: {
      type: ParameterType.INT,
      default: 0,
    },
    max: {
      type: ParameterType.INT,
      default: 100,
    },
    slider_start: {
      type: ParameterType.INT,
      default: 50,
    },
    step: {
      type: ParameterType.INT,
      default: 1,
    },
    labels: {
      type: ParameterType.HTML_STRING,
      default: [],
      array: true,
    },
    button_label: {
      type: ParameterType.STRING,
      default: "Reveal",
      array: false,
    },
    require_movement: {
      type: ParameterType.BOOL,
      default: false,
    },
    component: {
      type: ParameterType.SELECT,
      options: ["slider", "thermometer"],
      default: "slider"
    },
    prompt: {
      type: ParameterType.HTML_STRING,
      default: null,
    },
    stimulus_duration: {
      type: ParameterType.INT,
      default: null,
    },
    trial_duration: {
      type: ParameterType.INT,
      default: null,
    },
    response_ends_trial: {
      type: ParameterType.BOOL,
      default: true,
    },
  },
  data: {
    rt: {
      type: ParameterType.INT,
    },
    rating: {
      type: ParameterType.INT,
    },
    stimulus: {
      type: ParameterType.HTML_STRING,
    },
    slider_start: {
      type: ParameterType.INT,
    },
  }
};

type Info = typeof info;

class jsp_plugin_rate implements JsPsychPlugin<Info> {
  static info = info;

  constructor(private jsPsych: JsPsych) { }

  trial(display_element: HTMLElement, trial: TrialType<Info>) {

    if (!trial.stimulus || trial.stimulus.length < 2)
      throw Error(info.name + " received invalid stimulus string array.")

    // half of the thumb width value from jspsych.css, used to adjust the label positions
    var half_thumb_width = 7.5;

    const wrapper = document.createElement("div");
    wrapper.id = "jspsych-html-slider-response-wrapper";
    wrapper.style = "margin: 3em 0px;";

    const stimulus = document.createElement("div");
    stimulus.style = "margin: 3em;"

    const box = document.createElement("div");
    box.classList.add("storm-box");
    box.innerHTML = "<span>?</span>";
    stimulus.appendChild(box);

    trial.stimulus.forEach((stim, i)=>{
      const el = document.createElement("img");
      el.src = stim;
      el.classList.add("storm-image");
      if (trial.style)
        el.style = trial.style[i] || "";
      el.hidden = true;
      stimulus.appendChild(el);
    });

    const container = document.createElement("div");
    container.classList.add("jspsych-html-slider-response-container");
    container.style = "position:relative; margin: 0 auto 3em auto;";

    const slider = document.createElement("input");
    slider.id = "jspsych-html-slider-response-response";
    slider.classList.add("jspsych-slider");
    slider.type = "range";
    slider.value = trial.slider_start?.toString() || "0";
    slider.min = trial.min?.toString() || "0";
    slider.max = trial.max?.toString() || "100";
    slider.step = trial.step?.toString() || "1";

    const labels = document.createElement("div");
    if (trial.labels) {
      for (let i = 0; i < trial.labels.length; i++) {
        const label_width_perc = 100 / (trial.labels.length - 1);
        const percent_of_range = i * (100 / (trial.labels.length - 1));
        const percent_dist_from_center = ((percent_of_range - 50) / 50) * 100;
        const offset = (percent_dist_from_center * half_thumb_width) / 100;

        const el = document.createElement("div");

        switch (trial.component) {
          
          case "thermometer":
            el.style = "position: absolute; display: inline-block; " + 
              "transform: translateX(calc(-100% - 25px)) translateY(-50%); " +
              `top: calc(${100-percent_of_range}% + ${10 - 30*(100-percent_of_range)/100}px);`;
            break;

          default:
            el.style = "border: 1px solid transparent; display: inline-block; position: absolute; " +
              `left:calc(${percent_of_range}% - (${label_width_perc}% / 2) - ${offset}px);` +
              `text-align: center; width: ${label_width_perc}%;`;
        }

        el.innerHTML = "<span style=\"text-align: center; font-size: 80%;\">" + trial.labels[i] + "</span>";
        labels.appendChild(el);
      }
    }

    if (trial.prompt) {
      const prompt = document.createElement("div");
      prompt.innerHTML = trial.prompt
      wrapper.appendChild(prompt);
    }

    wrapper.appendChild(container);
    container.appendChild(slider);
    
    if (trial.component == "thermometer") {
      slider.classList.add("storm-rating-temperature");

      const bulb = document.createElement("div");
      bulb.classList.add("storm-rating-temperature-bulb");
      container.appendChild(bulb);
    }

    container.appendChild(labels);

    const button = document.createElement("button");
    button.id = "jspsych-html-slider-response-next";
    button.classList.add("jspsych-btn");
    if (trial.require_movement)
      button.disabled = true;
    button.innerHTML = trial.button_label || "";

    display_element.appendChild(wrapper);
    display_element.appendChild(stimulus);
    display_element.appendChild(button);

    const response = {
      rt: NaN,
      rating: NaN,
    };

    if (trial.require_movement) {
      const enable_button = () => { button.disabled = false; };
      slider.addEventListener("mousedown", enable_button);
      slider.addEventListener("touchstart", enable_button);
      slider.addEventListener("change", enable_button);
    }

    const end_trial = () => {
      // save data
      var trialdata = {
        rt: response.rt,
        stimulus: trial.stimulus,
        slider_start: trial.slider_start,
        rating: response.rating,
      };

      // next trial
      this.jsPsych.finishTrial(trialdata);
    };

    button.addEventListener("click", () => {
      // measure response time
      var endTime = performance.now();
      response.rt = Math.round(endTime - startTime);
      response.rating = slider.valueAsNumber;

      // Reveal the hidden stimulus.
      slider.disabled = true;
      button.disabled = true;
      // TODO: Handle the participant taking too long.

      if (trial.stimulus_duration && trial.stimulus) {

        trial.stimulus.forEach((stim, i)=>{
          this.jsPsych.pluginAPI.setTimeout(()=>{
            const node = stimulus.children.item(i+1) as HTMLElement;
            (node.previousSibling as HTMLElement).hidden = true;
            node.hidden = false;
          }, (trial.stimulus_duration || 0)*(i));
        });

        this.jsPsych.pluginAPI.setTimeout(end_trial, trial.stimulus_duration*2);
        return;
      }

      end_trial();
    });

    // end trial if trial_duration is set
    if (typeof trial.trial_duration === "number") {
      this.jsPsych.pluginAPI.setTimeout(end_trial, trial.trial_duration);
    }

    var startTime = performance.now();
  }

}

export default jsp_plugin_rate;