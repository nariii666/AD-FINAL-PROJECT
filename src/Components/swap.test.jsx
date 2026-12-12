import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import Swap from "./swap";

test("sends a swap proposal with the offered item and requested item", () => {
  const onSubmit = jest.fn();
  render(<Swap requestedItem="Ceramic mug" onSubmit={onSubmit} />);

  fireEvent.change(screen.getByLabelText("Item you offer"), {
    target: { value: "Canvas tote" },
  });
  fireEvent.change(screen.getByLabelText("Offer details (optional)"), {
    target: { value: "Like new" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send swap proposal" }));

  expect(onSubmit).toHaveBeenCalledWith({
    offeredItem: { title: "Canvas tote", description: "Like new" },
    requestedItem: "Ceramic mug",
  });
  expect(screen.getByRole("status")).toHaveTextContent("sent in the chat");
});
