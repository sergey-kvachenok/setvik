import { type AddAction, AddButtons, type AddPlace } from './add-buttons';

type Props = AddAction & { readonly place: AddPlace };

/** A dashed button that adds one more of what is over it. */
export const AddButton = ({ place, ...action }: Props) => (
  <AddButtons place={place} actions={[action]} />
);
