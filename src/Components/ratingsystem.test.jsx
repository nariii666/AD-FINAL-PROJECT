import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import RatingSystem from "./ratingsystem";

test("supports keyboard selection and clamps invalid rating values", () => {
  const onChange = jest.fn();
  render(<RatingSystem value={4} interactive onChange={onChange} />);

  expect(screen.getByRole("radiogroup")).toHaveAttribute("aria-label", "4 out of 5 rating");
  fireEvent.keyDown(screen.getByRole("radio", { name: "4 stars" }), {
    key: "ArrowRight",
  });
  expect(onChange).toHaveBeenCalledWith(5);

  render(<RatingSystem value={8} />);
  expect(screen.getByRole("img")).toHaveAttribute("aria-label", "5 out of 5 rating");
});
